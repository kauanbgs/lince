// Shows a controller's buttons, sticks and vibration. Inlined in the page by
// scripts/prerender.mjs.
(() => {
  const box = document.getElementById("tool");
  const text = JSON.parse(box.dataset.text);
  const find = (name) => box.querySelector(`[data-${name}]`);
  const panel = find("panel");
  const picker = find("picker");
  const buttons = find("buttons");
  const sticks = find("sticks");
  const vibrate = find("vibrate");
  let shown = "";
  let chosen = null;

  const pads = () => [...(navigator.getGamepads?.() ?? [])].filter((pad) => pad?.connected);

  function element(tag, className, content) {
    const node = document.createElement(tag);
    node.className = className;
    if (content) node.textContent = content;
    return node;
  }

  /** Draws the parts this controller has; paint() then moves them. */
  function draw(pad) {
    buttons.replaceChildren(
      ...pad.buttons.map((_, index) => {
        const node = element("div", "cp-button");
        const label =
          pad.mapping === "standard" && text.buttons[index]
            ? text.buttons[index]
            : `${text.button} ${index + 1}`;
        node.append(element("span", "", label), element("b", "", "0"));
        return node;
      }),
    );
    sticks.replaceChildren(
      ...Array.from({ length: Math.floor(pad.axes.length / 2) }, (_, index) => {
        const node = element("div", "cp-stick");
        const circle = element("div", "cp-stick-circle");
        circle.append(element("i", ""));
        node.append(
          circle,
          element("span", "", [text.left, text.right][index] ?? `${text.stick} ${index + 1}`),
          element("b", "", "0.00"),
        );
        return node;
      }),
    );
    vibrate.hidden = !pad.vibrationActuator;
  }

  function paint() {
    const list = pads();
    const pad = list.find((item) => item.index === chosen) ?? list[0];
    panel.hidden = !pad;
    find("status").textContent = pad ? pad.id : text.waiting;
    const key = list.map((item) => `${item.index}:${item.id}`).join("|") + `#${pad?.index}`;
    if (key !== shown) {
      shown = key;
      picker.hidden = list.length < 2;
      picker.replaceChildren(
        ...list.map((item) => {
          const option = element("option", "", `${item.index + 1}. ${item.id}`);
          option.value = item.index;
          option.selected = item === pad;
          return option;
        }),
      );
      if (pad) draw(pad);
    }
    if (pad) {
      pad.buttons.forEach((button, index) => {
        const node = buttons.children[index];
        if (!node) return;
        node.classList.toggle("on", button.pressed || button.value > 0.1);
        node.lastChild.textContent = button.value.toFixed(button.value % 1 ? 2 : 0);
      });
      [...sticks.children].forEach((node, index) => {
        const x = pad.axes[index * 2];
        const y = pad.axes[index * 2 + 1];
        node.querySelector("i").style.transform = `translate(${x * 46}px, ${y * 46}px)`;
        node.lastChild.textContent = Math.hypot(x, y).toFixed(2);
      });
    }
    requestAnimationFrame(paint);
  }

  picker.addEventListener("change", () => {
    chosen = Number(picker.value);
  });
  vibrate.addEventListener("click", async () => {
    const list = pads();
    const pad = list.find((item) => item.index === chosen) ?? list[0];
    try {
      await pad.vibrationActuator.playEffect("dual-rumble", {
        duration: 600,
        strongMagnitude: 1,
        weakMagnitude: 1,
      });
    } catch {
      find("note").textContent = text.noVibration;
    }
  });
  paint();
})();
