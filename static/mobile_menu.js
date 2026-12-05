document.addEventListener("DOMContentLoaded", () => {
    const menuButton = document.getElementById("mobileMenuButton");
    const sidebar = document.querySelector(".sidebar");
    const backdrop = document.getElementById("sidebarBackdrop");

    if (!menuButton || !sidebar || !backdrop) return;

    function closeMenu() {
        sidebar.classList.remove("mobile-open");
        backdrop.classList.remove("active");
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.setAttribute("aria-label", "Open navigation menu");
        menuButton.textContent = "☰";
    }

    menuButton.addEventListener("click", () => {
        const isOpen = sidebar.classList.toggle("mobile-open");

        backdrop.classList.toggle("active", isOpen);
        menuButton.setAttribute("aria-expanded", String(isOpen));
        menuButton.setAttribute(
            "aria-label",
            isOpen ? "Close navigation menu" : "Open navigation menu"
        );
        menuButton.textContent = isOpen ? "✕" : "☰";
    });

    backdrop.addEventListener("click", closeMenu);

    sidebar.querySelectorAll(".nav-item").forEach(link => {
        link.addEventListener("click", closeMenu);
    });
});
