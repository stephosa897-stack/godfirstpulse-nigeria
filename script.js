const SUPABASE_URL = "https://pumnvszcwwxzutghzbcd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_LTnh_8iEsQ9JrSKMVkM9vw_GoWQ2v_S";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentExam = "WAEC";
let currentUser = null;
let currentProfile = null;
let subjects = [];
let streakCount = 1;

const defaultDates = {
  WAEC: "2027-05-10",
  JAMB: "2027-04-20",
  NECO: "2027-06-15"
};

function getExamDate(exam) {
  return localStorage.getItem(`gfp_date_${exam}`) || defaultDates[exam];
}

function saveExamDate(val) {
  if (!val) return;
  localStorage.setItem(`gfp_date_${currentExam}`, val);
  renderCountdown();
}

function renderCountdown() {
  const dateStr = getExamDate(currentExam);
  const input = document.getElementById("exam-date-input");
  if (input) input.value = dateStr;

  const target = new Date(`${dateStr}T00:00:00`);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil((target - todayStart) / 86400000);

  const el = document.getElementById("countdown-text");
  if (!el) return;
  if (isNaN(diffDays)) {
    el.textContent = "Set an exam date";
  } else if (diffDays > 0) {
    el.textContent = `${diffDays} day${diffDays === 1 ? "" : "s"} left until ${currentExam}`;
  } else if (diffDays === 0) {
    el.textContent = `${currentExam} starts today!`;
  } else {
    el.textContent = `${currentExam} date passed (${Math.abs(diffDays)}d ago)`;
  }
}

function getTargetScore(exam) {
  return Number(localStorage.getItem(`gfp_target_${exam}`) || 75);
}

function saveTargetScore(val) {
  const num = Math.max(1, Math.min(100, Number(val) || 75));
  localStorage.setItem(`gfp_target_${currentExam}`, String(num));
  render();
}

let timerSeconds = 25 * 60;
let timerInterval = null;

function updateTimerDisplay() {
  const mins = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const secs = String(timerSeconds % 60).padStart(2, "0");
  const el = document.getElementById("timer-display");
  if (el) el.textContent = `${mins}:${secs}`;
}

function startTimer() {
  if (timerInterval) return;
  timerInterval = setInterval(() => {
    if (timerSeconds > 0) {
      timerSeconds--;
      updateTimerDisplay();
    } else {
      pauseTimer();
      alert("Focus session complete! Great work.");
    }
  }, 1000);
}

function pauseTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
}

function resetTimer() {
  pauseTimer();
  timerSeconds = 25 * 60;
  updateTimerDisplay();
}

function setAuthMessage(msg, isError = false) {
  const el = document.getElementById("auth-message");
  el.textContent = msg;
  el.style.color = isError ? "#b91c1c" : "#0f766e";
}

async function ensureProfile(user) {
  if (!user) {
    currentProfile = null;
    return;
  }

  const pendingName = localStorage.getItem("gfp_pending_name") || "";
  const pendingClass = localStorage.getItem("gfp_pending_class") || "";

  const { data } = await supabaseClient
    .from("student_profiles")
    .select("user_id, full_name, class_level, email")
    .eq("user_id", user.id)
    .maybeSingle();

  if (data) {
    if (pendingName && pendingClass) {
      const { data: updated } = await supabaseClient
        .from("student_profiles")
        .update({ full_name: pendingName, class_level: pendingClass })
        .eq("user_id", user.id)
        .select("user_id, full_name, class_level, email")
        .single();
      localStorage.removeItem("gfp_pending_name");
      localStorage.removeItem("gfp_pending_class");
      currentProfile = updated || data;
    } else {
      currentProfile = data;
    }
  } else {
    const fallbackName = pendingName || user.email.split("@")[0];
    const fallbackClass = pendingClass || "SS3";
    const { data: inserted } = await supabaseClient
      .from("student_profiles")
      .insert({
        user_id: user.id,
        full_name: fallbackName,
        class_level: fallbackClass,
        email: user.email
      })
      .select("user_id, full_name, class_level, email")
      .single();
    localStorage.removeItem("gfp_pending_name");
    localStorage.removeItem("gfp_pending_class");
    currentProfile = inserted || {
      user_id: user.id,
      full_name: fallbackName,
      class_level: fallbackClass,
      email: user.email
    };
  }

  const banner = document.getElementById("student-dashboard-banner");
  if (banner && currentProfile) {
    banner.textContent = `Student Dashboard — ${currentProfile.full_name} (${currentProfile.class_level})`;
  }
}

async function loadRegisteredStudents() {
  if (!currentUser) return;
  const { data, error } = await supabaseClient
    .from("student_profiles")
    .select("full_name, class_level")
    .order("created_at", { ascending: true });

  if (error) return;
  const listEl = document.getElementById("registered-students-list");
  const countEl = document.getElementById("registered-count");
  if (!listEl || !countEl) return;

  const rows = data || [];
  countEl.textContent = String(rows.length);

  listEl.innerHTML = rows.length
    ? rows.map(r => `<span class="student-pill">${r.full_name.replace(/</g, "&lt;")} • ${r.class_level.replace(/</g, "&lt;")}</span>`).join("")
    : `<p style="color:#64748b; margin:0;">No registered students yet.</p>`;
}

async function registerUser() {
  const fullName = document.getElementById("auth-name").value.trim();
  const classLevel = document.getElementById("auth-class").value;
  const email = document.getElementById("auth-email").value.trim();
  const password = document.getElementById("auth-password").value;
  const btn = document.getElementById("register-btn");

  if (!fullName) {
    setAuthMessage("Please enter your full name.", true);
    return;
  }
  if (!classLevel) {
    setAuthMessage("Please select your class (JSS1–SS3).", true);
    return;
  }
  if (!email || password.length < 6) {
    setAuthMessage("Enter a valid email and a password of at least 6 characters.", true);
    return;
  }

  localStorage.setItem("gfp_pending_name", fullName);
  localStorage.setItem("gfp_pending_class", classLevel);

  btn.disabled = true;
  btn.textContent = "Creating account...";
  setAuthMessage("Contacting server, please wait...");

  try {
    const { data: authData, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, class_level: classLevel } }
    });
    if (error) {
      setAuthMessage(error.message, true);
    } else if (authData.session) {
      setAuthMessage("Account created! Loading your personal study planner...");
    } else {
      setAuthMessage("Registration sent! Confirm your email, then sign in—your name and class will save automatically.");
    }
  } catch (err) {
    setAuthMessage("Error: " + err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Register Account";
  }
}

async function loginUser() {
  const fullName = document.getElementById("auth-name").value.trim();
  const classLevel = document.getElementById("auth-class").value;
  const email = document.getElementById("auth-email").value.trim();
  const password = document.getElementById("auth-password").value;
  const btn = document.getElementById("login-btn");

  if (fullName) localStorage.setItem("gfp_pending_name", fullName);
  if (classLevel) localStorage.setItem("gfp_pending_class", classLevel);

  btn.disabled = true;
  btn.textContent = "Signing in...";
  setAuthMessage("Signing you in...");

  try {
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthMessage(error.message, true);
    } else {
      setAuthMessage("Signed in successfully.");
    }
  } catch (err) {
    setAuthMessage("Error: " + err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Sign In";
  }
}

async function signOutUser() {
  await supabaseClient.auth.signOut();
}

async function syncStreak() {
  if (!currentUser) {
    streakCount = 0;
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  const { data } = await supabaseClient
    .from("student_streaks")
    .select("streak_count, last_active_date")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  if (!data) {
    await supabaseClient.from("student_streaks").insert({
      user_id: currentUser.id,
      streak_count: 1,
      last_active_date: today
    });
    streakCount = 1;
    return;
  }

  if (data.last_active_date === today) {
    streakCount = data.streak_count;
  } else if (data.last_active_date === yesterday) {
    const nextStreak = data.streak_count + 1;
    await supabaseClient
      .from("student_streaks")
      .update({ streak_count: nextStreak, last_active_date: today })
      .eq("user_id", currentUser.id);
    streakCount = nextStreak;
  } else {
    await supabaseClient
      .from("student_streaks")
      .update({ streak_count: 1, last_active_date: today })
      .eq("user_id", currentUser.id);
    streakCount = 1;
  }
}

async function loadSubjects() {
  if (!currentUser) {
    subjects = [];
    render();
    return;
  }

  const { data, error } = await supabaseClient
    .from("student_subjects")
    .select("id, exam, subject_name, score, confidence, weak_topic")
    .eq("user_id", currentUser.id)
    .order("id", { ascending: true });

  if (error) {
    alert("Could not load your subjects: " + error.message);
    return;
  }

  subjects = data || [];
  render();
}

async function updateAccessUI(user) {
  currentUser = user || null;
  const authCard = document.getElementById("auth-card");
  const appContent = document.getElementById("app-content");
  const userBar = document.getElementById("user-bar");
  const userEmail = document.getElementById("user-email");

  if (currentUser) {
    authCard.style.display = "none";
    appContent.style.display = "block";
    userBar.style.display = "flex";
    userEmail.textContent = `Signed in as ${currentUser.email}`;
    await ensureProfile(currentUser);
    await syncStreak();
    await loadSubjects();
    await loadRegisteredStudents();
    renderCountdown();
    loadMessages();
  } else {
    subjects = [];
    currentProfile = null;
    streakCount = 0;
    authCard.style.display = "block";
    appContent.style.display = "none";
    userBar.style.display = "none";
    userEmail.textContent = "";
    render();
  }
}

supabaseClient.auth.onAuthStateChange((_event, session) => {
  updateAccessUI(session?.user || null);
});

async function initAuth() {
  updateTimerDisplay();
  const { data: { session } } = await supabaseClient.auth.getSession();
  await updateAccessUI(session?.user || null);
}

function switchExam(exam) {
  currentExam = exam;
  document.getElementById("exam-title").textContent = `${exam} Readiness Tracker`;
  document.querySelectorAll(".tab").forEach(btn => {
    btn.classList.toggle("active", btn.textContent.includes(exam));
  });
  renderCountdown();
  render();
  loadMessages();
}

async function addSubject() {
  if (!currentUser) return;

  const name = document.getElementById("subject").value.trim();
  const score = Number(document.getElementById("score").value);
  const confidence = Number(document.getElementById("confidence").value);
  const weakTopicInput = document.getElementById("weak-topic");
  const weak_topic = weakTopicInput ? weakTopicInput.value.trim() : "";

  if (!name || isNaN(score) || score < 0 || score > 100) {
    alert("Please enter a subject name and a score between 0 and 100.");
    return;
  }

  const { data, error } = await supabaseClient
    .from("student_subjects")
    .insert({
      user_id: currentUser.id,
      exam: currentExam,
      subject_name: name,
      score,
      confidence,
      weak_topic
    })
    .select("id, exam, subject_name, score, confidence, weak_topic")
    .single();

  if (error) {
    alert("Could not save subject: " + error.message);
    return;
  }

  subjects.push(data);
  document.getElementById("subject").value = "";
  document.getElementById("score").value = "";
  if (weakTopicInput) weakTopicInput.value = "";
  render();
}

async function updateWeakTopic(id, topic) {
  if (!currentUser) return;

  const { error } = await supabaseClient
    .from("student_subjects")
    .update({ weak_topic: topic.trim() })
    .eq("id", id)
    .eq("user_id", currentUser.id);

  if (!error) {
    const item = subjects.find(s => s.id === id);
    if (item) item.weak_topic = topic.trim();
  }
}

async function removeSubject(id) {
  if (!currentUser) return;

  const { error } = await supabaseClient
    .from("student_subjects")
    .delete()
    .eq("id", id)
    .eq("user_id", currentUser.id);

  if (error) {
    alert("Could not remove subject: " + error.message);
    return;
  }

  subjects = subjects.filter(item => item.id !== id);
  render();
}

function render() {
  const list = subjects.filter(s => s.exam === currentExam);
  const tbody = document.getElementById("subject-list");
  const weeklyHours = Number(document.getElementById("weekly-hours").value);
  document.getElementById("hours-val").textContent = weeklyHours;

  const targetPct = getTargetScore(currentExam);
  const targetInput = document.getElementById("target-input");
  if (targetInput && document.activeElement !== targetInput) {
    targetInput.value = targetPct;
  }

  tbody.innerHTML = "";
  if (list.length === 0) {
    document.getElementById("avg-score").textContent = "0%";
    document.getElementById("gap-stat").innerHTML = `<strong>Gap:</strong> +${targetPct}% needed`;
    document.getElementById("extra-stat").innerHTML = currentExam === "JAMB"
      ? `<strong>Projected UTME:</strong> 0 / 400 • <strong>Streak:</strong> ${streakCount}d`
      : `<strong>Target:</strong> ${targetPct}% • <strong>Streak:</strong> ${streakCount}d`;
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

    const safeTopic = (s.weak_topic || "").replace(/"/g, "&quot;");

    tbody.innerHTML += `
      <tr>
        <td>${s.subject_name}</td>
        <td>${s.score}%</td>
        <td>${s.confidence}/5</td>
        <td><input type="text" value="${safeTopic}" placeholder="e.g. Quadratic eq." onchange="updateWeakTopic(${s.id}, this.value)" style="width: 130px; padding: 4px;"></td>
        <td class="${badgeClass}">${priority}</td>
        <td>${hours} hrs/wk</td>
        <td><button onclick="removeSubject(${s.id})">Remove</button></td>
      </tr>
    `;
  });

  const avg = Math.round(totalScore / list.length);
  document.getElementById("avg-score").textContent = `${avg}%`;

  const diff = targetPct - avg;
  document.getElementById("gap-stat").innerHTML = diff > 0
    ? `<strong>Gap:</strong> <span style="color:#b91c1c;">+${diff}% needed</span>`
    : `<strong>Gap:</strong> <span style="color:#0f766e;">Target met!</span>`;

  const extraStat = document.getElementById("extra-stat");
  if (currentExam === "JAMB") {
    const projected = Math.round((avg / 100) * 400);
    extraStat.innerHTML = `<strong>Projected UTME:</strong> ${projected} / 400 • <strong>Streak:</strong> ${streakCount}d`;
  } else {
    extraStat.innerHTML = `<strong>Target:</strong> ${targetPct}% • <strong>Streak:</strong> ${streakCount}d`;
  }
}

async function loadMessages() {
  if (!currentUser) return;
  const chatTitle = document.getElementById("chat-title");
  if (chatTitle) chatTitle.textContent = `${currentExam} Student Chat`;

  const { data, error } = await supabaseClient
    .from("chat_messages")
    .select("sender_email, message, created_at")
    .eq("exam", currentExam)
    .order("created_at", { ascending: true })
    .limit(50);

  if (error) return;
  const box = document.getElementById("chat-messages");
  if (!box) return;

  box.innerHTML = data.length
    ? data.map(m => `
        <div style="margin-bottom: 8px;">
          <strong>${m.sender_email.split("@")[0]}:</strong>
          <span>${m.message.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</span>
        </div>
      `).join("")
    : `<p style="color:#64748b; margin:0;">No messages in ${currentExam} yet. Start the conversation!</p>`;

  box.scrollTop = box.scrollHeight;
}

async function sendMessage() {
  if (!currentUser) return;
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text) return;

  const { error } = await supabaseClient.from("chat_messages").insert({
    user_id: currentUser.id,
    sender_email: currentUser.email,
    exam: currentExam,
    message: text
  });

  if (error) {
    alert("Could not send message: " + error.message);
    return;
  }

  input.value = "";
  loadMessages();
}

setInterval(() => {
  if (currentUser) {
    loadMessages();
    loadRegisteredStudents();
  }
}, 4000);

initAuth();
