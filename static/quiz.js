
const $ = (id) => document.getElementById(id);

let quizData = [];

// Check which quiz page is currently open
const isQuestionsPage =
    window.location.pathname === "/quiz/questions";


// ==========================================
// PAGE 1: QUIZ SETUP PAGE
// ==========================================

if (!isQuestionsPage) {

    const classSelect = $("classSelect");
    const subjectSelect = $("subjectSelect");
    const topicInput = $("topicInput");
    const makeQuizBtn = $("makeQuizBtn");
    const quizArea = $("quizArea");

    // Load recommendations when class changes
    if (classSelect) {
        classSelect.addEventListener("change", loadRecommendations);
    }

    // Generate AI Quiz and navigate to a separate page
    if (makeQuizBtn) {
        makeQuizBtn.addEventListener("click", async () => {

            const topic = topicInput.value.trim() ||
                "General " + subjectSelect.value;

            const questionCount = Number($("questionCount").value);

            quizArea.textContent =
                "Generating your AI quiz. Please wait...";

            makeQuizBtn.disabled = true;

            try {
                const response = await fetch("/api/quiz", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        class_name: classSelect.value,
                        topic: topic,
                        subject: subjectSelect.value,
                        question_count: questionCount
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.error || "Could not generate the quiz."
                    );
                }

                if (!Array.isArray(data.questions) ||
                    data.questions.length !== questionCount) {

                    const received = Array.isArray(data.questions)
                        ? data.questions.length
                        : 0;

                    throw new Error(
                        `You requested ${questionCount} questions, but Gemini returned ${received}.`
                    );
                }

                // Store quiz data for the separate questions page
                sessionStorage.setItem(
                    "learnmateQuiz",
                    JSON.stringify({
                        class_name: classSelect.value,
                        subject: subjectSelect.value,
                        topic: topic,
                        questions: data.questions
                    })
                );

                // Open the separate questions page
                window.location.href = "/quiz/questions";

            } catch (error) {

                quizArea.textContent = error.message;
                makeQuizBtn.disabled = false;

            }
        });
    }

    // Load existing dashboard information
    loadQuizHistory();
    loadQuizStats();
    loadRecommendations();
}


// ==========================================
// PAGE 2: SEPARATE QUIZ QUESTIONS PAGE
// ==========================================

if (isQuestionsPage) {

    const storedQuiz = sessionStorage.getItem("learnmateQuiz");

    if (!storedQuiz) {

        const area = $("quizArea");

        if (area) {
            area.textContent =
                "No active quiz found. Please generate a new quiz.";
        }

    } else {

        const quiz = JSON.parse(storedQuiz);

        quizData = quiz.questions;

        // Display quiz details
        const quizTitle = $("quizTitle");

        if (quizTitle) {
            quizTitle.textContent = quiz.topic;
        }

        const quizDetails = $("quizDetails");

        if (quizDetails) {
            quizDetails.textContent =
                `${quiz.class_name} | ${quiz.subject} | ${quizData.length} Questions`;
        }

        renderQuiz(quiz);
    }
}


// ==========================================
// DISPLAY QUIZ QUESTIONS
// ==========================================

function renderQuiz(quiz) {

    const area = $("quizArea");

    if (!area) return;

    area.innerHTML = "";

    let score = 0;
    let answeredCount = 0;

    const mistakes = [];

    quizData.forEach((q, index) => {

        const wrapper = document.createElement("div");
        wrapper.className = "quiz-question-card";

        const title = document.createElement("h3");
        title.className = "quiz-question";
        title.textContent = `${index + 1}. ${q.question}`;

        wrapper.appendChild(title);

        q.options.forEach((option, optionIndex) => {

            const button = document.createElement("button");

            button.className = "quiz-option";
            button.textContent = option;
            button.type = "button";

            button.addEventListener("click", () => {

                // Prevent answering the same question twice
                if (wrapper.dataset.answered === "true") return;

                wrapper.dataset.answered = "true";
                answeredCount++;

                // Lock all options for this question
                const allButtons =
                    wrapper.querySelectorAll("button");

                allButtons.forEach(b => {
                    b.disabled = true;
                });

                button.classList.add("selected");

                const isCorrect = optionIndex === q.answer;

                if (isCorrect) {

                    score++;

                    button.classList.add("correct");

                } else {

                    button.classList.add("incorrect");

                    mistakes.push({
                        question: q.question,
                        selected_answer: q.options[optionIndex],
                        correct_answer: q.options[q.answer],
                        explanation: q.explanation
                    });

                    // Highlight the correct answer
                    allButtons[q.answer].classList.add("correct");
                }

                // Display explanation
                const result = document.createElement("p");

                result.className = "quiz-result";

                result.textContent =
                    (isCorrect ? "Correct! " : "Not quite. ") +
                    q.explanation;

                wrapper.appendChild(result);

                // Save results after all questions are answered
                if (answeredCount === quizData.length) {

                    showFinalResult(
                        quiz,
                        score,
                        mistakes
                    );
                }

            });

            wrapper.appendChild(button);

        });

        area.appendChild(wrapper);

    });

}


// ==========================================
// DISPLAY AND SAVE FINAL RESULT
// ==========================================

async function showFinalResult(quiz, score, mistakes) {

    const area = $("quizArea");

    const finalResult = document.createElement("h2");

    finalResult.textContent =
        `Quiz completed! Your score: ${score}/${quizData.length}`;

    area.appendChild(finalResult);

    const saveStatus = document.createElement("p");

    saveStatus.className = "muted";
    saveStatus.textContent = "Saving your quiz score...";

    area.appendChild(saveStatus);

    // Prevent saving the same quiz more than once
    if (area.dataset.saved === "true") return;

    area.dataset.saved = "true";

    try {

        const response = await fetch("/api/quiz-history", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                class_name: quiz.class_name,
                subject: quiz.subject,
                topic: quiz.topic,
                total_questions: quizData.length,
                score: score,
                mistakes: mistakes
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Could not save your score."
            );
        }

        saveStatus.textContent =
            "Your quiz score has been saved!";

        // Clear stored quiz after successful saving
        sessionStorage.removeItem("learnmateQuiz");

        // Add a button to return to the quiz dashboard
        const backButton = document.createElement("button");

        backButton.className = "primary-button";
        backButton.textContent = "Back to Quiz Dashboard";

        backButton.addEventListener("click", () => {
            window.location.href = "/quiz";
        });

        area.appendChild(backButton);

    } catch (error) {

        console.error("Quiz history error:", error);

        saveStatus.textContent =
            "Your score could not be saved. Please try again later.";

        area.dataset.saved = "false";
    }

}


// ==========================================
// LOAD DASHBOARD STATISTICS
// ==========================================

async function loadQuizStats() {

    try {

        const response = await fetch("/api/quiz-stats");

        const stats = await response.json();

        if (!response.ok) {
            throw new Error("Could not load dashboard statistics.");
        }

        if ($("totalQuizzes")) {
            $("totalQuizzes").textContent = stats.total_quizzes;
        }

        if ($("averageAccuracy")) {
            $("averageAccuracy").textContent =
                stats.average_accuracy + "%";
        }

        if ($("bestScore")) {
            $("bestScore").textContent =
                stats.best_score + "%";
        }

        if ($("activeDays")) {
            $("activeDays").textContent = stats.active_days;
        }

    } catch (error) {

        console.error("Dashboard statistics error:", error);

    }

}


// ==========================================
// LOAD QUIZ HISTORY
// ==========================================

async function loadQuizHistory() {

    const historyArea = $("quizHistory");

    if (!historyArea) return;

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

            card.append(
                heading,
                details,
                score,
                date
            );

            historyArea.appendChild(card);

        });

    } catch (error) {

        console.error("Quiz history loading error:", error);

        historyArea.textContent =
            "Unable to load quiz history.";

    }

}



// ==========================================
// FORMAT AI RECOMMENDATION TEXT SAFELY
// ==========================================

function renderRecommendationText(container, content) {
    container.innerHTML = "";

    const lines = content.split("\n");
    let currentList = null;

    function addInlineText(element, text) {
        const parts = text.split(/(\*\*.*?\*\*|\$.*?\$)/g);

        parts.forEach(part => {
            if (part.startsWith("**") && part.endsWith("**")) {
                const strong = document.createElement("strong");
                strong.textContent = part.slice(2, -2);
                element.appendChild(strong);
            } else if (part.startsWith("$") && part.endsWith("$")) {
                const span = document.createElement("span");
                span.className = "recommendation-math";

                span.textContent = part.slice(1, -1)
                    .replace(/\\times/g, "×")
                    .replace(/\\div/g, "÷")
                    .replace(/\\cdot/g, "·")
                    .replace(/\^2/g, "²")
                    .replace(/\^3/g, "³");

                element.appendChild(span);
            } else {
                element.appendChild(document.createTextNode(part));
            }
        });
    }

    lines.forEach(line => {
        const trimmed = line.trim();

        if (!trimmed) {
            currentList = null;
            return;
        }

        const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
        const boldHeadingMatch = trimmed.match(/^\*\*(.+?)\*\*:?$/);

        const plainHeadingMatch = trimmed.match(
    /^(Topics to Revise|Practice Recommendations|Progression Suggestions):?$/i
);

if (headingMatch || boldHeadingMatch || plainHeadingMatch) {
            currentList = null;

            const heading = document.createElement("h4");
            heading.textContent = (
    headingMatch || boldHeadingMatch || plainHeadingMatch
)[1]
                .replace(/:$/, "");

            container.appendChild(heading);
            return;
        }

        const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
        const numberedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);

        if (bulletMatch || numberedMatch) {
            const isNumbered = Boolean(numberedMatch);

            if (!currentList ||
                currentList.tagName !== (isNumbered ? "OL" : "UL")) {
                currentList = document.createElement(
                    isNumbered ? "ol" : "ul"
                );
                container.appendChild(currentList);
            }

            const item = document.createElement("li");
            addInlineText(item, (bulletMatch || numberedMatch)[1]);
            currentList.appendChild(item);
            return;
        }

        currentList = null;

        const paragraph = document.createElement("p");
        addInlineText(paragraph, trimmed);
        container.appendChild(paragraph);
    });
}


// ==========================================
// LOAD PERSONALISED RECOMMENDATIONS
// ==========================================

async function loadRecommendations() {
    const recommendationsArea = $("recommendationsContent");
    const classSelect = $("classSelect");

    if (!recommendationsArea || !classSelect) return;

    recommendationsArea.textContent =
        "Analysing your learning performance...";

    try {
        const className = classSelect.value;

        const response = await fetch(
            `/api/recommendations?class_name=${encodeURIComponent(className)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Could not load recommendations."
            );
        }

        renderRecommendationText(
            recommendationsArea,
            data.recommendations || "No recommendations available."
        );

    } catch (error) {
        console.error("Recommendations error:", error);

        recommendationsArea.textContent =
            "Unable to generate recommendations right now. Please try again.";
    }
}
