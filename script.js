const SUPABASE_URL = "https://pumnvszcwwxzutghzbcd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_LTnh_8iEsQ9JrSKMVkM9vw_GoWQ2v_S";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STORAGE_KEY = "godfirstpulse_data_v1";
let currentExam = "WAEC";

const defaultData = {
  WAEC: [
    { name: "Mathematics", score: 52, confidence: 2 },
    { name: "English Language", score: 78, confidence: 4 },
    { name: "Physics", score: 61, confidence: 3 }
  ],
  JAMB: [
    { name: "Use of English", score: 72, confidence: 4 },
    { name: "Mathematics", score: 55, confidence: 2 },
    { name: "Physics", score: 64, confidence: 3 },
    { name: "Chemistry", score: 58, confidence: 2 }
  ],
  NECO: [
    { name: "Civic Education", score: 80, confidence: 5 },
    { name: "Biology", score: 65, confidence: 3 }
  ]
};

let data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultData;

function setAuthMessage(msg, isError = false) {
  const el = document.getElementById("auth-message");
  el.textContent = msg;
  el.style.color = isError ? "#b91c1c" : "#0f766e";
}

async function registerUser() {
  const email = document.getElementById("auth-email").value.trim();
  const password = document.getElementById("auth-password").value;

  if (!email || password
