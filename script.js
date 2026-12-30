const SUPABASE_URL = "https://pumnvszcwwxzutghzbcd.supabase.co/rest/v1/";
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

  if (!email || password.length < 6) {
    setAuthMessage("Enter a valid email and a password of at least 6 characters.", true);
    return;
  }

  const { data: authData, error } = await supabaseClient.auth.signUp({ email, password });
  if (error) {
    setAuthMessage(error.message, true);
    return;
  }

  if (authData.session) {
    setAuthMessage("Account created! Loading your study planner...");
  } else {
    setAuthMessage("Registration sent! Check your email inbox to confirm your account, then sign in.");
  }
}

async function loginUser() {
  const email = document.getElementById("auth-email").value.trim();
  const password = document.getElementById("auth-password").value;

  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) {
    setAuthMessage(error.message, true);
    return;
  }

  setAuthMessage("Signed in successfully.");
}

async function signOutUser() {
  await supabaseClient.auth.signOut();
}

function updateAccessUI(user) {
  const authCard = document.getElementById("auth-card");
  const appContent = document.getElementById("app-content");
  const userBar = document.getElementById("user-bar");
  const userEmail = document.getElementById("user-email");

  if (user) {
    authCard.style.display = "none";
    appContent.style.display = "block";
    userBar.style.display = "flex";
    userEmail.textContent = `Signed in as ${user.email}`;
    render();
  } else {
    authCard.style.display = "block";
    appContent.style.display = "none";
    userBar.style.display = "none";
    userEmail.textContent = "";
  }
}

supabaseClient.auth.onAuthStateChange((_event, session) => {
  updateAccessUI(session?.user || null);
});

async function initAuth() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  updateAccessUI(session?.user || null);
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function switchExam(exam) {
  currentExam = exam;
  document.getElementById("exam-title").textContent = `${exam} Readiness Tracker`;
  document.querySelectorAll(".tab").forEach(btn => {
    btn.classList.toggle("active", btn.textContent.includes(exam));
  });
  render();
}

function addSubject() {
  const name = document.getElementById("subject").value.trim();
  const score = Number(document.getElementById("score").value);
  const confidence = Number(document.getElementById("confidence").value);

  if (!name || isNaN(score) || score < 0 || score > 100) {
    alert("Please enter a subject name and a score between 0 and 100.");
    return;
  }

  data[currentExam].push({ name, score, confidence });
  saveData();
  document.getElementById("subject").value = "";
  document.getElementById("score").value = "";
  render();
}

function removeSubject(index) {
  data[currentExam].splice(index, 1);
  saveData();
  render();
}

function render() {
  const list = data[currentExam];
  const tbody = document.getElementById("subject-list");
  const weeklyHours = Number(document.getElementById("weekly-hours").value);
  document.getElementById("hours-val").textContent = weeklyHours;

  tbody.innerHTML = "";
  if (list.length === 0) {
    document.getElementById("avg-score").textContent = "0%";
    return;
  }

  const weights = list.map(s => Math.max(1, (100 - s.score) + (6 - s.confidence) * 10));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let totalScore = 0;

  list.forEach((s, i) => {
    totalScore += s.score;
    const hours = ((weights[i] / totalWeight) * weeklyHours).toFixed(1);

    let priority = "Low";
    let badgeClass = "badge-low";
    if (s.score < 60 || s.confidence <= 2) {
      priority = "High";
      badgeClass = "badge-high";
    } else if (s.score < 75 || s.confidence === 3) {
      priority = "Medium";
      badgeClass = "badge-med";
    }

    tbody.innerHTML += `
      <tr>
        <td>${s.name}</td>
        <td>${s.score}%</td>
        <td>${s.confidence}/5</td>
        <td class="${badgeClass}">${priority}</td>
        <td>${hours} hrs/wk</td>
        <td><button onclick="removeSubject(${i})">Remove</button></td>
      </tr>
    `;
  });

  const avg = Math.round(totalScore / list.length);
  document.getElementById("avg-score").textContent = `${avg}%`;

  const extraStat = document.getElementById("extra-stat");
  if (currentExam === "JAMB") {
    const projected = Math.round((avg / 100) * 400);
    extraStat.innerHTML = `<strong>Projected UTME:</strong> ${projected} / 400`;
  } else {
    extraStat.innerHTML = `<strong>Target:</strong> 75% (Distinction)`;
  }
}

initAuth();
