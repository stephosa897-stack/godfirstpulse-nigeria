const SUPABASE_URL = "https://pumnvszcwwxzutghzbcd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_LTnh_8iEsQ9JrSKMVkM9vw_GoWQ2v_S";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentExam = "WAEC";
let currentUser = null;
let currentProfile = null;
let subjects = [];
let registeredStudents = [];
let activeDirectStudent = null;
let streakCount = 1;

const defaultDates = {
  WAEC: "2027-05-10",
  JAMB: "2027-04-20",
  NECO: "2027-06-15"
};

const examSubjectsMap = {
  WAEC: ["English Language", "Mathematics", "Civic Education", "Biology", "Chemistry", "Physics", "Government", "Economics", "Literature in English", "Geography"],
  JAMB: ["Use of English", "Mathematics", "Biology", "Chemistry", "Physics", "Government", "Economics", "Literature in English"],
  NECO: ["English Language", "Mathematics", "Civic Education", "Biology", "Chemistry", "Physics", "Agricultural Science", "Economics", "Government"]
};

const examTimetables = {
  WAEC: [
    { day: "Monday", subject: "Mathematics", slot: "4:00 PM – 5:30 PM", activity: "Algebra & Geometry past questions" },
    { day: "Tuesday", subject: "English Language", slot: "4:00 PM – 5:30 PM", activity: "Comprehension, summary & lexis" },
    { day: "Wednesday", subject: "Biology / Chemistry", slot: "4:00 PM – 5:30 PM", activity: "Diagrams, equations & definitions" },
    { day: "Thursday", subject: "Physics / Government", slot: "4:00 PM – 5:30 PM", activity: "Formula drills & civic concepts" },
    { day: "Friday", subject: "Economics / Civic Ed.", slot: "4:00 PM – 5:00 PM", activity: "Weekly notes & weak-topic review" },
    { day: "Saturday", subject: "Timed Mock", slot: "10:00 AM – 12:00 PM", activity: "Full past-question practice & review" }
  ],
  JAMB: [
    { day: "Monday", subject: "Use of English", slot: "4:00 PM – 5:30 PM", activity: "CBT speed drills & idioms" },
    { day: "Tuesday", subject: "Mathematics", slot: "4:00 PM – 5:30 PM", activity: "Calculus, trig & word problems" },
    { day: "Wednesday", subject: "Subject 3 (Science/Arts)", slot: "4:00 PM – 5:30 PM", activity: "40-question timed CBT set" },
    { day: "Thursday", subject: "Subject 4 (Science/Arts)", slot: "4:00 PM – 5:30 PM", activity: "40-question timed CBT set" },
    { day: "Friday", subject: "Weak Topics", slot: "4:00 PM – 5:00 PM", activity: "Fix low-confidence topics" },
    { day: "Saturday", subject: "Full UTME Mock", slot: "9:30 AM – 11:30 AM", activity: "4-subject timed simulation" }
  ],
  NECO: [
    { day: "Monday", subject: "English Language", slot: "4:00 PM – 5:30 PM", activity: "Essay structure & oral/objective drill" },
    { day: "Tuesday", subject: "Mathematics", slot: "4:00 PM – 5:30 PM", activity: "Mensuration, statistics & equations" },
    { day: "Wednesday", subject: "Biology / Agric Science", slot: "4:00 PM – 5:30 PM", activity: "Specimens, crop/animal notes" },
    { day: "Thursday", subject: "Chemistry / Physics", slot: "4:00 PM – 5:30 PM", activity: "Practical principles & calculations" },
    { day: "Friday", subject: "Civic Ed. / Economics", slot: "4:00 PM – 5:00 PM", activity: "Key terms & summary checklist" },
    { day: "Saturday", subject: "Past Questions", slot: "10:00 AM – 11:30 AM", activity: "Review mistakes & update scores" }
  ]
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

function renderTimetable() {
  const titleEl = document.getElementById("timetable-title");
  const subjectsBox = document.getElementById("offered-subjects-box");
  const tbody = document.getElementById("timetable-body");
  if (!titleEl || !subjectsBox || !tbody) return;

  titleEl.textContent = `${currentExam} Subjects & Study Timetable`;
  const offered = examSubjectsMap[currentExam] || [];
  subjectsBox.innerHTML = `<div style="margin-bottom:6px;"><strong>Subjects Offered (${currentExam}):</strong></div>` +
    offered.map(sub => `<span class="subject-tag">${sub}</span>`).join("");

  const rows = examTimetables[currentExam] || [];
  tbody.innerHTML = rows.map(r => `
    <tr>
      <td><strong>${r.day}</strong></td>
      <td>${r.subject}</td>
      <td>${r.slot}</td>
      <td>${r.activity}</td>
    </tr>
  `).join("");
}

function loadClassroomStream() {
  const input = document.getElementById("classroom-url-input");
  const frame = document.getElementById("classroom-frame");
  const status = document.getElementById("classroom-status");
  if (!input || !frame) return;

  let raw = input.value.trim();
  if (!raw) return;

  const watchMatch = raw.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]+)/);
  if (watchMatch) {
    raw = `https://www.youtube.com/embed/${watchMatch[1]}`;
    input.value = raw;
  }

  if (!raw.startsWith("https://")) {
    if (status) status.textContent = "Please enter a valid https:// embed link.";
    return;
  }

  frame.src = raw;
  localStorage.setItem("gfp_classroom_url", raw);
  if (status) status.textContent = `Loaded classroom stream: ${raw}`;
}

function resetClassroomStream() {
  const input = document.getElementById("classroom-url-input");
  const frame = document.getElementById("classroom-frame");
  const status = document.getElementById("classroom-status");
  const fallback = "https://www.youtube.com/embed/dQw4w9WgXcQ";
  localStorage.removeItem("gfp_classroom_url");
  if (input) input.value = "";
  if (frame) frame.src = fallback;
  if (status) status.textContent = "Reset to default classroom video.";
}

function initClassroomStream() {
  const saved = localStorage.getItem("gfp_classroom_url");
  const frame = document.getElementById("classroom-frame");
  const input = document.getElementById("classroom-url-input");
  if (saved && frame) {
    frame.src = saved;
    if (input) input.value = saved;
  }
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

function startDirectChat(student) {
  if (!currentUser || !student) return;
  if (student.email && student.email === currentUser.email) {
    clearDirectChat();
    return;
  }
  activeDirectStudent = student;
  renderRegisteredStudents();
  loadMessages();
  const input = document.getElementById("chat-input");
  if (input) {
    input.placeholder = `Message ${student.full_name} directly...`;
    input.focus();
  }
  document.getElementById("chat-card")?.scrollIntoView({ behavior: "smooth" });
}

function clearDirectChat() {
  activeDirectStudent = null;
  const input = document.getElementById("chat-input");
  if (input) input.placeholder = "Share a study tip or question...";
  renderRegisteredStudents();
  loadMessages();
}

function getDirectRoomKey(emailA, emailB) {
  const pair = [emailA.toLowerCase(), emailB.toLowerCase()].sort();
  return `DM_${pair[0]}__${pair[1]}`;
}

function renderRegisteredStudents() {
  const listEl = document.getElementById("registered-students-list");
  const countEl = document.getElementById("registered-count");
  if (!listEl || !countEl) return;

  countEl.textContent = String(registeredStudents.length);

  listEl.innerHTML = registeredStudents.length
    ? registeredStudents.map(r => {
        const safeName = (r.full_name || "Student").replace(/</g, "&lt;");
        const safeClass = (r.class_level || "SS3").replace(/</g, "&lt;");
        const isActive = activeDirectStudent && activeDirectStudent.email === r.email;
        const encoded = encodeURIComponent(JSON.stringify(r));
        return `<button type="button" class="student-pill ${isActive ? "active-chat" : ""}" onclick="startDirectChat(JSON.parse(decodeURIComponent('${encoded}')))">${safeName} • ${safeClass}</button>`;
      }).join("")
    : `<p style="color:#64748b; margin:0;">No registered students yet.</p>`;
}

async function loadRegisteredStudents() {
  if (!currentUser) return;
  const { data, error } = await supabaseClient
    .from("student_profiles")
    .select("full_name, class_level, email")
    .order("created_at", { ascending: true });

  if (error) return;
  registeredStudents = data || [];
  renderRegisteredStudents();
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
    renderTimetable();
    initClassroomStream();
    renderQuiz();
    loadMessages();
  } else {
    subjects = [];
    currentProfile = null;
    activeDirectStudent = null;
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
  renderTimetable();
  initClassroomStream();
  renderQuiz();
  const { data: { session } } = await supabaseClient.auth.getSession();
  await updateAccessUI(session?.user || null);
}

function switchExam(exam) {
  currentExam = exam;
  activeDirectStudent = null;
  document.getElementById("exam-title").textContent = `${exam} Readiness Tracker`;
  document.querySelectorAll(".tab").forEach(btn => {
    btn.classList.toggle("active", btn.textContent.includes(exam));
  });
  renderCountdown();
  renderTimetable();
  render();
  renderQuiz();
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
        <td><button type="button" onclick="removeSubject(${s.id})">Remove</button></td>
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

const quizBank = [
  { exam: "JAMB", subject: "Mathematics", question: "Solve for x: 2x + 5 = 17.", options: ["x = 4", "x = 6", "x = 11", "x = 12"], answer: 1 },
  { exam: "WAEC", subject: "Mathematics", question: "Find the area of a circle with radius 7 cm (use π = 22/7).", options: ["44 cm²", "77 cm²", "154 cm²", "308 cm²"], answer: 2 },
  { exam: "NECO", subject: "Mathematics", question: "What is 25% of 240?", options: ["40", "48", "60", "80"], answer: 2 },
  { exam: "JAMB", subject: "Mathematics", question: "If y = 3x² - 2x + 1, find y when x = 2.", options: ["7", "9", "11", "15"], answer: 1 },

  { exam: "WAEC", subject: "English Language", question: "Choose the option nearest in meaning to 'Benevolent':", options: ["Harsh", "Kind-hearted", "Greedy", "Careless"], answer: 1 },
  { exam: "JAMB", subject: "English Language", question: "Choose the option opposite in meaning to 'Scarcity':", options: ["Shortage", "Abundance", "Rarity", "Lack"], answer: 1 },
  { exam: "NECO", subject: "English Language", question: "Neither the teacher nor the students ____ present yesterday.", options: ["was", "were", "is", "has"], answer: 1 },
  { exam: "WAEC", subject: "English Language", question: "The idiomatic expression 'to bite the bullet' means to:", options: ["Endure a painful task bravely", "Shoot a target", "Run away quickly", "Argue loudly"], answer: 0 },

  { exam: "NECO", subject: "Biology", question: "Which organelle is the powerhouse of the cell?", options: ["Ribosome", "Nucleus", "Mitochondrion", "Vacuole"], answer: 2 },
  { exam: "WAEC", subject: "Biology", question: "Which blood vessels carry blood away from the heart?", options: ["Veins", "Capillaries", "Arteries", "Venules"], answer: 2 },
  { exam: "JAMB", subject: "Biology", question: "Photosynthesis takes place mainly in the:", options: ["Roots", "Chloroplasts", "Xylem", "Phloem"], answer: 1 },
  { exam: "WAEC", subject: "Biology", question: "Which part of the human eye controls the amount of light entering it?", options: ["Retina", "Cornea", "Iris", "Optic nerve"], answer: 2 },

  { exam: "JAMB", subject: "Chemistry", question: "What is the chemical symbol for Sodium?", options: ["So", "Sd", "Na", "S"], answer: 2 },
  { exam: "WAEC", subject: "Chemistry", question: "What is the pH value of pure water at 25°C?", options: ["1", "5", "7", "14"], answer: 2 },
  { exam: "NECO", subject: "Chemistry", question: "Which gas is most abundant in Earth's atmosphere?", options: ["Oxygen", "Carbon dioxide", "Nitrogen", "Argon"], answer: 2 },
  { exam: "JAMB", subject: "Chemistry", question: "A solution with pH 2 is strongly:", options: ["Basic", "Neutral", "Acidic", "Amphoteric"], answer: 2 },

  { exam: "WAEC", subject: "Physics", question: "What is the SI unit of force?", options: ["Joule", "Watt", "Newton", "Pascal"], answer: 2 },
  { exam: "JAMB", subject: "Physics", question: "Speed equals distance divided by:", options: ["Mass", "Time", "Force", "Density"], answer: 1 },
  { exam: "NECO", subject: "Physics", question: "Which instrument is used to measure electric current?", options: ["Barometer", "Ammeter", "Hygrometer", "Thermometer"], answer: 1 },
  { exam: "WAEC", subject: "Physics", question: "Light travels fastest in a:", options: ["Glass block", "Water tank", "Vacuum", "Diamond"], answer: 2 },

  { exam: "WAEC", subject: "Government", question: "Which arm of government makes laws?", options: ["Executive", "Judiciary", "Legislature", "Civil Service"], answer: 2 },
  { exam: "JAMB", subject: "Government", question: "Rule of law means that:", options: ["Leaders are above the law", "Everyone is equal before the law", "Only judges read laws", "Laws never change"], answer: 1 },
  { exam: "NECO", subject: "Government", question: "Democracy is best defined as government:", options: ["By one ruler", "Of the people, by the people, for the people", "By the military only", "Without elections"], answer: 1 },
  { exam: "WAEC", subject: "Government", question: "A constitution is primarily a:", options: ["Budget table", "Set of fundamental rules for governing a state", "List of school rules", "Court judgment"], answer: 1 }
];

let selectedQuizSubject = "All";
let currentQuizIndex = 0;
let quizScore = 0;
let quizAnswered = false;

function getFilteredQuestions() {
  if (selectedQuizSubject === "All") return quizBank;
  return quizBank.filter(q => q.subject === selectedQuizSubject);
}

function changeQuizSubject(subj) {
  selectedQuizSubject = subj;
  currentQuizIndex = 0;
  quizScore = 0;
  quizAnswered = false;
  renderQuiz();
}

function renderQuiz() {
  const container = document.getElementById("quiz-container");
  const heading = document.getElementById("quiz-heading");
  if (!container) return;

  if (heading) {
    heading.textContent = `${currentExam} Practice Quiz (${selectedQuizSubject})`;
  }

  const pool = getFilteredQuestions();
  if (pool.length === 0) {
    container.innerHTML = `<p>No questions found for this subject.</p>`;
    return;
  }

  if (currentQuizIndex >= pool.length) {
    container.innerHTML = `<p><strong>Quiz Complete!</strong> You scored <strong>${quizScore} / ${pool.length}</strong> in ${selectedQuizSubject}.</p><button type="button" onclick="restartQuiz()">Try Again</button>`;
    return;
  }

  const q = pool[currentQuizIndex];
  const optionsHtml = q.options.map((opt, idx) => `
    <button type="button" onclick="checkQuizAnswer(${idx})" ${quizAnswered ? "disabled" : ""} style="display:block; width:100%; text-align:left; margin:6px 0; padding:8px 12px;">
      ${String.fromCharCode(65 + idx)}. ${opt}
    </button>
  `).join("");

  container.innerHTML = `
    <p style="margin:0 0 6px 0;"><strong>${q.exam} • ${q.subject}</strong> (Question ${currentQuizIndex + 1} of ${pool.length})</p>
    <p style="margin:0 0 10px 0;"><strong>${q.question}</strong></p>
    <div>${optionsHtml}</div>
    <div id="quiz-feedback" style="margin-top:8px; font-weight:600;"></div>
    <button id="next-quiz-btn" type="button" onclick="nextQuizQuestion()" style="display:none; margin-top:8px;">Next Question</button>
  `;
}

function checkQuizAnswer(selectedIdx) {
  if (quizAnswered) return;
  quizAnswered = true;
  const pool = getFilteredQuestions();
  const q = pool[currentQuizIndex];
  const feedback = document.getElementById("quiz-feedback");
  const nextBtn = document.getElementById("next-quiz-btn");

  if (selectedIdx === q.answer) {
    quizScore++;
    feedback.style.color = "#0f766e";
    feedback.textContent = `Correct! (${q.options[q.answer]})`;
  } else {
    feedback.style.color = "#b91c1c";
    feedback.textContent = `Not quite. Correct answer: ${q.options[q.answer]}`;
  }
  if (nextBtn) nextBtn.style.display = "inline-block";
}

function nextQuizQuestion() {
  currentQuizIndex++;
  quizAnswered = false;
  renderQuiz();
}

function restartQuiz() {
  currentQuizIndex = 0;
  quizScore = 0;
  quizAnswered = false;
  renderQuiz();
}

function getActiveChatChannel() {
  if (activeDirectStudent && activeDirectStudent.email && currentUser) {
    return getDirectRoomKey(currentUser.email, activeDirectStudent.email);
  }
  return currentExam;
}

async function loadMessages() {
  if (!currentUser) return;
  const chatTitle = document.getElementById("chat-title");
  const backBtn = document.getElementById("back-to-room-btn");
  const channel = getActiveChatChannel();

  if (chatTitle) {
    chatTitle.textContent = activeDirectStudent
      ? `Direct Chat with ${activeDirectStudent.full_name} (${activeDirectStudent.class_level || "Student"})`
      : `${currentExam} Student Chat`;
  }
  if (backBtn) {
    backBtn.style.display = activeDirectStudent ? "inline-block" : "none";
  }

  const { data, error } = await supabaseClient
    .from("chat_messages")
    .select("sender_email, message, created_at")
    .eq("exam", channel)
    .order("created_at", { ascending: true })
    .limit(50);

  if (error) return;
  const box = document.getElementById("chat-messages");
  if (!box) return;

  const emptyText = activeDirectStudent
    ? `No direct messages with ${activeDirectStudent.full_name} yet. Say hello!`
    : `No messages in ${currentExam} yet. Start the conversation!`;

  box.innerHTML = data.length
    ? data.map(m => `
        <div style="margin-bottom: 8px;">
          <strong>${m.sender_email.split("@")[0]}:</strong>
          <span>${m.message.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</span>
        </div>
      `).join("")
    : `<p style="color:#64748b; margin:0;">${emptyText}</p>`;

  box.scrollTop = box.scrollHeight;
}

async function sendMessage() {
  if (!currentUser) return;
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text) return;

  const channel = getActiveChatChannel();

  const { error } = await supabaseClient.from("chat_messages").insert({
    user_id: currentUser.id,
    sender_email: currentUser.email,
    exam: channel,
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
