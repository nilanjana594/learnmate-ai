const $ = (id) => document.getElementById(id);
const classSelect = $("classSelect");
const subjectSelect = $("subjectSelect");
const topicInput = $("topicInput");
const chatMessages = $("chatMessages");
// Submit question using Enter key
$("questionInput").addEventListener("keydown", function(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("askForm").requestSubmit();
  }
});
// Load and store the preferred AI tutor voice
let tutorVoice = null;

function loadTutorVoice() {
  const voices = window.speechSynthesis.getVoices();

  tutorVoice = voices.find(
    v => v.name === "Google UK English Female"
  ) || null;
}

loadTutorVoice();
window.speechSynthesis.onvoiceschanged = loadTutorVoice;


function addMessage(role, text) {
  const item = document.createElement("div");
  item.className = `message ${role}`;

  const label = document.createElement("div");
  label.className = "message-label";
  label.textContent = role === "user" ? "YOU" : "AI TUTOR";

  const body = document.createElement("div");
  body.textContent = text;

  item.append(label, body);

  // Voice controls for AI responses
if (role === "bot") {
  const speakButton = document.createElement("button");
  const pauseButton = document.createElement("button");
  const resumeButton = document.createElement("button");
  const stopButton = document.createElement("button");

  speakButton.className = "speak-button";
  pauseButton.className = "speak-button";
  resumeButton.className = "speak-button";
  stopButton.className = "speak-button";

  speakButton.textContent = "🔊 Read Aloud";
  pauseButton.textContent = "⏸ Pause";
  resumeButton.textContent = "▶ Resume";
  stopButton.textContent = "⏹ Stop";

  [speakButton, pauseButton, resumeButton, stopButton].forEach(button => {
    button.type = "button";
  });

  speakButton.addEventListener("click", () => {
  if (!("speechSynthesis" in window)) {
    alert("Text-to-Speech is not supported in this browser.");
    return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);

if (tutorVoice) {
  speech.voice = tutorVoice;
  speech.lang = tutorVoice.lang;
} else {
  speech.lang = "en-US";
}

speech.rate = 1.0;
speech.pitch = 1.0;

  speech.onend = () => {
    speakButton.textContent = "🔊 Read Aloud";
  };

  speech.onerror = () => {
    speakButton.textContent = "🔊 Read Aloud";
  };

  window.speechSynthesis.speak(speech);
  speakButton.textContent = "🔊 Playing...";
});

  pauseButton.addEventListener("click", () => {
    window.speechSynthesis.pause();
  });

  resumeButton.addEventListener("click", () => {
    window.speechSynthesis.resume();
  });

  stopButton.addEventListener("click", () => {
    window.speechSynthesis.cancel();
  });

  item.append(speakButton, pauseButton, resumeButton, stopButton);
}
  chatMessages.appendChild(item);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}


let conversationHistory = [];

async function askQuestion(question) {
  if (!question.trim()) return;
  addMessage("user", question);
  $("questionInput").value = "";
  const waiting = document.createElement("div");
  waiting.className = "message bot";
  waiting.textContent = "Your AI teacher is thinking...";
  chatMessages.appendChild(waiting);
  try {
    const response = await fetch("/api/ask", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
  question,
  class_name: classSelect.value,
  subject: subjectSelect.value,
  topic: topicInput.value,
  history: conversationHistory
})
    });
    const data = await response.json();
    waiting.remove();
    if (!response.ok) throw new Error(data.error || "Something went wrong.");
conversationHistory.push(
  { role: "user", content: question },
  { role: "model", content: data.answer }
);

conversationHistory = conversationHistory.slice(-10);

addMessage("bot", data.answer + (data.mode === "Demo" ? "\n\n[Demo mode — connect an AI API key for live AI answers.]" : ""));  } catch (error) {
    waiting.remove();
    addMessage("bot", `Sorry, I couldn't answer that. ${error.message}`);
  }
}

$("askForm").addEventListener("submit", (event) => {
  event.preventDefault();
  askQuestion($("questionInput").value);
});
document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => askQuestion(button.dataset.question));
});

async function loadProgress() {
  const response = await fetch("/api/progress");
  const items = await response.json();
  const list = $("progressList");
  list.innerHTML = "";
  if (!items.length) {
    list.innerHTML = '<p class="empty-state">No topics saved yet. Add one when you need more practice.</p>';
    return;
  }
  items.forEach(item => {
    const row = document.createElement("div");
    row.className = "progress-item";
    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = item.topic;
    const meta = document.createElement("small");
    meta.textContent = `${item.class_name} · ${item.subject} · ${item.updated_at}`;
    info.append(title, meta);
    const status = document.createElement("span");
    status.className = "status";
    status.textContent = item.status;
    row.append(info, status);
    list.appendChild(row);
  });
}
$("saveWeakBtn").addEventListener("click", async () => {
  const topic = $("weakTopicInput").value.trim();
  if (!topic) return;
  const response = await fetch("/api/progress", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({topic, class_name: classSelect.value, subject: subjectSelect.value, status: "Needs practice"})
  });
  const data = await response.json();
  if (!response.ok) { alert(data.error || "Could not save topic."); return; }
  $("weakTopicInput").value = "";
  loadProgress();
});


let quizData = [];

$("makeQuizBtn").addEventListener("click", async () => {
  const topic = topicInput.value.trim() || "General " + subjectSelect.value;
  const questionCount = Number($("questionCount").value);
  const area = $("quizArea");

  area.textContent = "Generating your AI quiz. Please wait...";

  $("makeQuizBtn").disabled = true;

  try {
    const response = await fetch("/api/quiz", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
  class_name: classSelect.value,
  topic: topic,
  subject: subjectSelect.value,
  question_count: questionCount
})
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Could not generate the quiz.");
    }

    if (!Array.isArray(data.questions) || data.questions.length !== questionCount) {
  const received = Array.isArray(data.questions)
    ? data.questions.length
    : 0;

  throw new Error(
    `You requested ${questionCount} questions, but Gemini returned ${received}.`
  );
}

    quizData = data.questions;
    renderQuiz();

  } catch (error) {
    area.textContent = error.message;
  } finally {
    $("makeQuizBtn").disabled = false;
  }
});


function renderQuiz() {
  const area = $("quizArea");
  area.innerHTML = "";

  let score = 0;
  let answeredCount = 0;
  const mistakes = [];

  quizData.forEach((q, index) => {
    const wrapper = document.createElement("div");

    const title = document.createElement("p");
    title.className = "quiz-question";
    title.textContent = `${index + 1}. ${q.question}`;

    wrapper.appendChild(title);

    q.options.forEach((option, optionIndex) => {
      const button = document.createElement("button");

      button.className = "quiz-option";
      button.textContent = option;
      button.type = "button";

      button.addEventListener("click", () => {
        if (wrapper.dataset.answered === "true") return;

        wrapper.dataset.answered = "true";
        answeredCount++;

        [...wrapper.querySelectorAll("button")].forEach(b => {
          b.disabled = true;
        });

        button.classList.add("selected");

        const isCorrect = optionIndex === q.answer;
if (isCorrect) {
  score++;
} else {
  mistakes.push({
    question: q.question,
    selected_answer: q.options[optionIndex],
    correct_answer: q.options[q.answer],
    explanation: q.explanation
  });
}

        const result = document.createElement("p");
        result.className = "quiz-result";

        result.textContent =
          (isCorrect ? "Correct! " : "Not quite. ") +
          q.explanation;

        wrapper.appendChild(result);

        if (answeredCount === quizData.length) {
          const finalResult = document.createElement("h3");

          finalResult.textContent =
            `Quiz completed! Your score: ${score}/${quizData.length}`;

          area.appendChild(finalResult);

          // Save the completed quiz score
          const saveStatus = document.createElement("p");
          saveStatus.className = "muted";
          saveStatus.textContent = "Saving your quiz score...";
          area.appendChild(saveStatus);

          fetch("/api/quiz-history", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              class_name: classSelect.value,
              subject: subjectSelect.value,
              topic: topicInput.value.trim() ||
                     "General " + subjectSelect.value,
             total_questions: quizData.length,
             score: score,
             mistakes: mistakes
            })
          })
          .then(async response => {
            const data = await response.json();

            if (!response.ok) {
              throw new Error(data.error || "Could not save score.");
            }

            saveStatus.textContent = "Your quiz score has been saved!";
            loadQuizHistory();
          })
          .catch(error => {
            console.error("Quiz history error:", error);
            saveStatus.textContent =
              "Your score could not be saved. Please try again later.";
          });
        }
      });

      wrapper.appendChild(button);
    });

    area.appendChild(wrapper);
  });
}

async function loadQuizStats() {
  try {
    const response = await fetch("/api/quiz-stats");
    const stats = await response.json();

    if (!response.ok) {
      throw new Error("Could not load dashboard statistics.");
    }

    $("totalQuizzes").textContent = stats.total_quizzes;
    $("averageAccuracy").textContent = stats.average_accuracy + "%";
    $("bestScore").textContent = stats.best_score + "%";
    $("activeDays").textContent = stats.active_days;

  } catch (error) {
    console.error("Dashboard statistics error:", error);
  }
}


async function loadQuizHistory() {
  const historyArea = $("quizHistory");

  try {
    const response = await fetch("/api/quiz-history");
    const history = await response.json();

    if (!response.ok) {
      throw new Error("Could not load quiz history.");
    }

    historyArea.innerHTML = "";

    if (history.length === 0) {
      historyArea.textContent =
        "No quiz attempts yet. Complete your first quiz!";
      return;
    }

    history.forEach(item => {
      const card = document.createElement("div");
      card.className = "history-item";

      const heading = document.createElement("h3");
      heading.textContent = item.topic;

      const details = document.createElement("p");
      details.textContent =
        `${item.subject} | ${item.class_name}`;

      const score = document.createElement("p");
      score.textContent =
        `Score: ${item.score}/${item.total_questions}`;

      const date = document.createElement("p");
      date.textContent =
        `Participated on: ${item.completed_at}`;

      card.appendChild(heading);
      card.appendChild(details);
      card.appendChild(score);
      card.appendChild(date);

      historyArea.appendChild(card);
    });

    } catch (error) {
    console.error("Quiz history loading error:", error);
    historyArea.textContent = "Unable to load quiz history.";
  }
}


// Load AI personalised recommendations
async function loadRecommendations() {
  const recommendationsArea = $("recommendationsContent");

  recommendationsArea.textContent =
    "Analysing your learning performance...";

  try {
    const className = classSelect.value;

    const response = await fetch(
      `/api/recommendations?class_name=${encodeURIComponent(className)}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Could not load recommendations.");
    }

    recommendationsArea.textContent = data.recommendations;
    recommendationsArea.style.whiteSpace = "pre-line";

  } catch (error) {
    console.error("Recommendations error:", error);

    recommendationsArea.textContent =
      "Unable to generate recommendations right now. Please try again.";
  }
}


loadProgress();
loadProgress();
loadQuizHistory();
loadQuizStats();
loadRecommendations();

// ===============================
// SPEECH-TO-TEXT (MICROPHONE)
// ===============================

const micButton = document.getElementById("micButton");
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
  const recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
recognition.continuous = true;
recognition.interimResults = true;

  micButton.addEventListener("click", () => {
    recognition.start();
  });

  recognition.onresult = (event) => {
  let transcript = "";

  for (let i = 0; i < event.results.length; i++) {
    transcript += event.results[i][0].transcript + " ";
  }

  $("questionInput").value = transcript.trim();
};

  recognition.onstart = () => {
    micButton.textContent = "🔴";
    micButton.title = "Listening...";
  };

  recognition.onend = () => {
    micButton.textContent = "🎤";
    micButton.title = "Speak your question";
  };

  recognition.onerror = (event) => {
    micButton.textContent = "🎤";
    alert("Microphone error: " + event.error);
  };

} else {
  micButton.disabled = true;
  micButton.title = "Speech recognition is not supported in this browser";
  alert("Speech recognition is not supported in this browser. Please try Google Chrome.");
}
