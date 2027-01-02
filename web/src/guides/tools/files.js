// The file button and drop area the file tools share.
window.linceFiles = (box, show) => {
  const input = box.querySelector("input[type=file]");
  const area = box.querySelector(".cp-drop");
  const open = (files) =>
    show(files).catch(() => {
      box.querySelector("[data-status]").textContent = JSON.parse(box.dataset.text).unreadable;
    });
  input.addEventListener("change", () => {
    open([...input.files]);
    input.value = "";
  });
  for (const type of ["dragenter", "dragover"])
    area.addEventListener(type, (event) => {
      event.preventDefault();
      area.classList.add("over");
    });
  for (const type of ["dragleave", "drop"])
    area.addEventListener(type, () => area.classList.remove("over"));
  area.addEventListener("drop", (event) => {
    event.preventDefault();
    open([...event.dataTransfer.files]);
  });
};
