// Keys
const ATTD_KEY = "attendant_list_v1";
const USERS_KEY = "fs_users_v1";
const TX_KEY = "fs_txs_v2";

// Load local storage
let attendants = JSON.parse(localStorage.getItem(ATTD_KEY) || "[]");
let users = JSON.parse(localStorage.getItem(USERS_KEY) || "{}");
let fraudTx = JSON.parse(localStorage.getItem(TX_KEY) || "[]");

// Save utility
function save(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

// Tab switching
document.querySelectorAll(".tab-btn").forEach(btn=>{
  btn.addEventListener("click", ()=>{
    document.querySelectorAll(".tab-btn").forEach(b=>b.classList.remove("active"));
    btn.classList.add("active");

    document.querySelectorAll(".tab-panel").forEach(p=>p.style.display="none");
    document.getElementById(btn.dataset.tab).style.display="block";
  });
});

// Validation helpers
function validAttdID(id){ return /^ATD\d{4}$/i.test(id); }
function validIC(ic){ return /^\d{12}$/.test(ic); }

function out(id,txt){ document.getElementById(id).textContent = txt; }

// =============== REGISTER ATTENDANT ===============
document.getElementById("btn_reg_attd").addEventListener("click", ()=>{
  let id = document.getElementById("attd_id").value.trim().toUpperCase();

  if(!validAttdID(id)){
    return out("attd_output","❌ Invalid ID.\nFormat must be: ATD1234");
  }
  if(attendants.includes(id)){
    return out("attd_output","⚠ Already registered.");
  }

  attendants.push(id);
  save(ATTD_KEY, attendants);
  out("attd_output",`✅ Attendant Registered\nID: ${id}`);
});

// =============== SCAN CUSTOMER (Simulated QR) ===============
document.getElementById("btn_scan_ic").addEventListener("click", () => {
  let ic = document.getElementById("scan_ic").value.trim();
  let liters = Number(document.getElementById("scan_liters").value);

  if (!users[ic]) {
    return out("scan_output", "❌ Customer not registered in system.");
  }

  let u = users[ic];

  // Eligibility: only exactly 12 digits
  u.eligible = ic.length === 12;

  let eligibilityText = u.eligible
    ? "Eligible — Subsidised Price"
    : "Not Eligible — Market Price";

  if (liters > u.quota) {
    return out(
      "scan_output",
      `❗ Not enough quota.\nRemaining: ${u.quota}L\n\n` +
      `📌 Eligibility: ${eligibilityText}`
    );
  }

  u.quota -= liters;
  save(USERS_KEY, users);

  out(
    "scan_output",
    `✅ QR Scanned Successfully\n` +
    `👤 Name: ${u.name}\n` +
    `🚗 Vehicle: ${u.vehicle}\n` +
    `📌 Eligibility: ${eligibilityText}\n` +
    `⛽ Bought: ${liters}L\n` +
    `🔄 Remaining Quota: ${u.quota}L`
  );
});

// ===== QR SCAN POPUP =====
const qrPopup = document.getElementById("qr_popup");
const btnOpenPopup = document.getElementById("btn_open_scan_popup");
const btnPopupSuccess = document.getElementById("popup_success");
const btnPopupFail = document.getElementById("popup_fail");

// Open popup
btnOpenPopup.addEventListener("click", () => {
  qrPopup.style.display = "flex";
});

// If success
btnPopupSuccess.addEventListener("click", () => {
  qrPopup.style.display = "none";
  out("scan_output", "✅ QR Scanned Successfully!\nYou may now process the purchase.");
});

// If fail
btnPopupFail.addEventListener("click", () => {
  qrPopup.style.display = "none";
  out("scan_output", "❌ QR Scan Failed.\nPlease try again.");
});

// =============== FRAUD: Add Transaction ===============
document.getElementById("btn_add_fraud_tx").addEventListener("click", ()=>{
  let ic = document.getElementById("f_ic").value.trim();
  let station = document.getElementById("f_station").value.trim() || "Unknown";
  let d = Number(document.getElementById("f_distance").value);

  if(!validIC(ic)) return out("fraud_add_output","❌ Invalid MyKad.");

  fraudTx.push({
    ic,
    station,
    distance:d,
    ts:new Date().toISOString()
  });

  save(TX_KEY, fraudTx);

  out("fraud_add_output",
    `Added:\nIC: ${ic}\nStation: ${station}\nDistance: ${d} km`
  );
});

// =============== FRAUD CHECK ===============
document.getElementById("btn_run_fraud").addEventListener("click", ()=>{
  if(fraudTx.length < 2){
    return out("fraud_output","Not enough data for fraud check.");
  }

  let flagged = [];

  for(let i=0;i<fraudTx.length;i++){
    for(let j=i+1;j<fraudTx.length;j++){
      let a = fraudTx[i], b = fraudTx[j];
      if(a.ic !== b.ic) continue;

      let t1 = new Date(a.ts), t2 = new Date(b.ts);
      let mins = Math.abs(t2 - t1)/60000;

      // Impossible distance
      if(a.distance > 40 && mins < 15){
        flagged.push(`${a.ic} 🚨 Impossible travel\nTime: ${mins.toFixed(1)} min\nDistance: ${a.distance} km`);
      }

      // Too frequent
      if(mins < 20){
        flagged.push(`${a.ic} ⚠ Too frequent transactions\n${a.station} → ${b.station}\n${mins.toFixed(1)} min`);
      }

      // Same station suspicious
      if(a.distance < 1){
        flagged.push(`${a.ic} ❗ Same-location suspicious refuel\nDistance: ${a.distance} km`);
      }
    }
  }

  out("fraud_output",
    flagged.length ? flagged.join("\n\n") : "✅ No fraud detected."
  );
});

// =============== CLEAR FRAUD DATA ===============
document.getElementById("btn_clear_fraud").addEventListener("click", ()=>{
  fraudTx = [];
  save(TX_KEY, fraudTx);
  out("fraud_output","Fraud data cleared.");
  out("fraud_add_output","No transaction added yet.");
});
