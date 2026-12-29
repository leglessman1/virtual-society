import type { PlayerPrivate, PlayerPublic, TownState } from "../../shared/types";

export class Hud {
  private readonly hud = el("hud");
  private readonly join = el("join-screen");
  private readonly nameInput = document.querySelector<HTMLInputElement>("#name-input")!;
  private readonly joinBtn = document.querySelector<HTMLButtonElement>("#join-btn")!;
  private readonly joinError = el("join-error");
  private readonly prompt = el("prompt");
  private readonly toasts = el("toasts");
  private toastTimers: number[] = [];

  constructor() {
    const saved = localStorage.getItem("virtual-society-name");
    if (saved) this.nameInput.value = saved;
    const params = new URLSearchParams(location.search);
    const auto = params.get("name");
    if (auto) this.nameInput.value = auto;
  }

  bindJoin(onJoin: (name: string) => void): void {
    const submit = () => onJoin(this.nameInput.value);
    this.joinBtn.addEventListener("click", submit);
    this.nameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") submit();
    });
    this.nameInput.focus();
    const params = new URLSearchParams(location.search);
    if (params.get("autostart") === "1" && this.nameInput.value.trim()) {
      submit();
    }
  }

  showJoinError(text: string): void {
    this.joinError.hidden = false;
    this.joinError.textContent = text;
  }

  enterWorld(name: string): void {
    localStorage.setItem("virtual-society-name", name);
    this.join.hidden = true;
    this.hud.hidden = false;
  }

  setPrompt(text: string | null): void {
    if (!text) {
      this.prompt.hidden = true;
      return;
    }
    this.prompt.hidden = false;
    this.prompt.textContent = text;
  }

  toast(text: string): void {
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = text;
    this.toasts.appendChild(node);
    const timer = window.setTimeout(() => node.remove(), 4200);
    this.toastTimers.push(timer);
    while (this.toasts.children.length > 5) this.toasts.firstElementChild?.remove();
  }

  render(youName: string, you: PlayerPrivate, town: TownState, players: PlayerPublic[]): void {
    setText("stat-name", youName);
    setText("stat-money", `$${you.money}`);
    setText("stat-food", String(you.food));
    setText("stat-hunger", `${Math.round(you.hunger)}`);
    setText("stat-duty", you.dutyDoneToday ? "Done" : "Pending");
    setText("stat-day", `Day ${town.day}`);
    setText("stat-clock", town.clock);
    setText("stat-power", `${Math.round(town.power)}`);
    setText("stat-water", `${Math.round(town.water)}`);
    setText("stat-online", String(town.online));
    setText("stat-duties-town", String(town.dutiesCompletedToday));

    setWidth("hunger-fill", you.hunger);
    setWidth("power-fill", town.power);
    setWidth("water-fill", town.water);

    const starve = el("starve-warning");
    starve.hidden = !you.starving;

    const util = el("utility-warning");
    const notes: string[] = [];
    if (town.power < 40) notes.push("Power is low — lights are dim and flickering.");
    if (town.water < 40) notes.push("Water is low — ration notices posted around town.");
    if (town.power < 15) notes.push("Blackout risk: check the Power Station generators.");
    if (town.water < 15) notes.push("Drought risk: inspect the Water Works pumps.");
    util.hidden = notes.length === 0;
    util.textContent = notes.join(" ");

    const list = document.querySelector("#player-list")!;
    list.innerHTML = players
      .map((p) => `<li>${escapeHtml(p.name)}</li>`)
      .join("");
  }
}

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node;
}

function setText(id: string, value: string): void {
  el(id).textContent = value;
}

function setWidth(id: string, value: number): void {
  el(id).style.width = `${Math.max(0, Math.min(100, value))}%`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}
