// Runs before the first drawing, so that saved work does not move the page (see workspace.css).
try {
  if (localStorage.getItem("tf-lesson/pl-04/3") || localStorage.getItem("tf-lesson/pl-04/2")) {
    document.documentElement.setAttribute("data-lesson-saved", "");
  }
} catch {
  // Storage is blocked, so there is no saved work.
}
