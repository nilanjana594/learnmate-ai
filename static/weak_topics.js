
const $ = (id) => document.getElementById(id);

async function loadProgress() {
    const response = await fetch("/api/progress");
    const items = await response.json();

    const list = $("progressList");
    list.innerHTML = "";

    if (!response.ok || !Array.isArray(items)) {
        list.innerHTML = '<p class="empty-state">Could not load your saved topics. Please refresh the page.</p>';
        return;
    }

    if (!items.length) {
        list.innerHTML = '<p class="empty-state">No topics saved yet. Add one when you need more practice.</p>';
        return;
    }

    items.forEach(item => {
        const row = document.createElement("div");
        row.className = "progress-item";
        row.style.cursor = "pointer";
        row.title = "Click to practise this topic";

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

        row.addEventListener("click", () => {
            const params = new URLSearchParams({
                class_name: item.class_name,
                subject: item.subject,
                topic: item.topic
            });

            window.location.href = `/quiz?${params.toString()}`;
        });

        list.appendChild(row);
    });
}

$("saveWeakBtn").addEventListener("click", async () => {
    const topic = $("weakTopicInput").value.trim();

    if (!topic) {
        alert("Please enter a topic first.");
        return;
    }

    const response = await fetch("/api/progress", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            topic: topic,
            class_name: $("classSelect").value,
            subject: $("subjectSelect").value,
            status: "Needs practice"
        })
    });

    const data = await response.json();

    if (!response.ok) {
        alert(data.error || "Could not save topic.");
        return;
    }

    $("weakTopicInput").value = "";
    await loadProgress();
});

$("weakTopicInput").addEventListener("keydown", event => {
    if (event.key === "Enter") {
        $("saveWeakBtn").click();
    }
});

loadProgress();
