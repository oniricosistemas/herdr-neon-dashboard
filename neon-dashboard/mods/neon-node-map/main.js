import { View, div } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { spaces, agents, machines, theme, run, nextCommand } from "herdr";

const PAGE = 12;
const statusText = status => ({ working: "working", blocked: "blocked · needs you", done: "done", idle: "idle" })[status] ?? "no agent";
const STAGES = ["SPACES", "TABS", "AGENTS"];

export default class NeonNodeMap extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.scroll = STAGES.map(() => ScrollHandle.new());
    this.selected = [null, null, null];
    this.active = [null, null, null];
    this.reveal = [null, null, null];
    this.stage = 0;
    this.size = { width: 900, height: 300 };
    cx.spawn(async cx => {
      for (;;) {
        if (await nextCommand() === "focus") { this.handle.focus(); cx.notify(); }
      }
    });
  }

  snapshot() {
    const allSpaces = spaces(), allAgents = agents();
    const space = allSpaces.find(s => s.active);
    const tab = space?.tabs.find(t => t.active);
    const spaceName = space ? `${space.machine ?? "local"} / ${space.name}` : "No active space";
    const tabName = tab ? `${tab.index}. ${tab.name}${tab.settled ? " [settled]" : ""}` : "No active tab";
    const groups = [
      allSpaces.map(s => ({ key: `space:${s.id}`, name: s.name, context: `${s.machine ?? "local"} / ${s.tabs.length} tabs`, status: s.status, active: s.active, command: "space.select", args: { id: s.id } })),
      (space?.tabs ?? []).map(t => ({ key: `tab:${t.id}`, name: `${t.index}. ${t.name}${t.settled ? " [settled]" : ""}`, context: spaceName, status: t.status, active: t.active, command: "tab.select", args: { id: t.id } })),
      allAgents.filter(a => tab && a.tab === tab.id).map(a => ({ key: `agent:${a.address}`, name: a.title || a.program?.name || a.app || a.address, context: `${a.address} / ${spaceName} → ${tabName}`, status: a.status, active: a.focused, command: "agent.focus", args: { terminal: a.address } }))
    ];
    groups.forEach((rows, i) => {
      const activeIndex = rows.findIndex(r => r.active);
      const activeKey = activeIndex >= 0 ? rows[activeIndex].key : null;
      if (activeKey !== this.active[i]) {
        this.active[i] = activeKey;
        if (activeKey) {
          this.selected[i] = activeKey;
          this.reveal[i] = activeIndex;
        }
      }
      if (!rows.some(r => r.key === this.selected[i])) {
        const fallbackIndex = activeIndex >= 0 ? activeIndex : rows.length ? 0 : -1;
        this.selected[i] = fallbackIndex >= 0 ? rows[fallbackIndex].key : null;
        this.reveal[i] = fallbackIndex >= 0 ? fallbackIndex : null;
      }
    });
    const spaceWorking = Boolean(space && allAgents.some(a => a.space === space.id && a.status === "working"));
    const tabWorking = Boolean(tab && allAgents.some(a => a.tab === tab.id && a.status === "working"));
    return { groups, parents: ["All machines", spaceName, tabName], flow: [spaceWorking, tabWorking] };
  }

  movePage(stage, delta, groups, cx) {
    const rows = groups[stage];
    const at = Math.max(0, rows.findIndex(r => r.key === this.selected[stage]));
    const page = Math.max(0, Math.min(Math.max(0, Math.ceil(rows.length / PAGE) - 1), Math.floor(at / PAGE) + delta));
    this.stage = stage;
    this.selected[stage] = rows[page * PAGE]?.key ?? null;
    this.scroll[stage].scroll_to_item(0);
    cx.notify();
  }

  moveItem(stage, delta, groups, cx) {
    const rows = groups[stage];
    if (!rows.length) return;
    const current = Math.max(0, rows.findIndex(r => r.key === this.selected[stage]));
    const next = (current + delta + rows.length) % rows.length;
    const row = rows[next];
    this.stage = stage;
    this.selected[stage] = row.key;
    this.reveal[stage] = next;
    run(row.command, row.args);
    cx.notify();
  }

  key(e, cx, groups) {
    const rows = groups[this.stage];
    let at = Math.max(0, rows.findIndex(r => r.key === this.selected[this.stage]));
    const key = e.keystroke;
    if (key === "enter" || key === "space") {
      const row = rows[at];
      if (row) run(row.command, row.args);
    } else if (key === "escape") run("pane.go", { direction: "down" });
    else if (key === "m") run("layout.switch", { name: "main" });
    else if (key === "left" || key === "right") this.stage = Math.max(0, Math.min(2, this.stage + (key === "left" ? -1 : 1)));
    else if (key === "pageup" || key === "pagedown") this.movePage(this.stage, key === "pageup" ? -1 : 1, groups, cx);
    else if (["up", "down", "home", "end"].includes(key)) {
      at = key === "home" ? 0 : key === "end" ? rows.length - 1 : at + (key === "up" ? -1 : 1);
      at = Math.max(0, Math.min(rows.length - 1, at));
      this.selected[this.stage] = rows[at]?.key ?? null;
      this.scroll[this.stage].scroll_to_item(at % PAGE);
    } else return;
    cx.stop_propagation();
    cx.notify();
  }

  render() {
    const t = theme(), { groups, parents, flow } = this.snapshot();
    this.reveal.forEach((index, stage) => {
      if (index !== null) {
        this.scroll[stage].scroll_to_item(index % PAGE);
        this.reveal[stage] = null;
      }
    });
    const narrow = this.size.width < 760;
    const unavailable = machines().filter(m => m.layout !== "ready").length;
    const button = (id, label, action) => div().id(id).px(7).py(3).rounded(3).flex_none().text_size(11).text_color(t.accent)
      .border(1).border_color(t.border).bg(t.chrome).hover(s => s.bg(t.hover)).cursor_pointer().on_click(action).child(label);
    const lane = stage => {
      const rows = groups[stage];
      const at = Math.max(0, rows.findIndex(r => r.key === this.selected[stage]));
      const page = Math.floor(at / PAGE);
      const color = stage === 1 ? t.ansi5 : t.accent;
      return v_flex().id(`lane-${stage}`).flex_1().min_w(0).h_full().gap(6)
        .child(h_flex().h(21).flex_none().min_w(0).gap(6).items_center()
          .child(div().font_semibold().text_color(color).child(`${stage + 1} / ${STAGES[stage]}`))
          .child(div().text_size(10).text_color(t.muted).child(String(rows.length))))
        .child(div().h(15).flex_none().truncate().text_size(10).text_color(t.muted).tooltip(parents[stage]).child(parents[stage]))
        .child(v_flex().id(`lane-scroll-${stage}`).h(Math.max(16, this.size.height - 182)).flex_none().min_w(0).gap(7).overflow_y_scrollbar().track_scroll(this.scroll[stage])
          .when(rows.length === 0, el => el.child(div().p(8).rounded(4).border(1).border_color(t.border).bg(t.chrome).text_color(t.muted).child(stage === 0 ? "No spaces. Use the shipped + menu to start." : stage === 1 ? "No tabs in the active space." : "No reporting agents in the active tab. Terminals remain below.")))
          .children(rows.slice(page * PAGE, (page + 1) * PAGE).map(r => v_flex().id(r.key).h(70).flex_none().min_w(0).px(10).py(6).gap(3)
            .bg(r.active ? t.selected : t.surface).rounded(5).border(1)
            .border_color(this.handle.is_focused() && this.stage === stage && r.key === this.selected[stage] ? t.accent : r.active ? color : t.border)
            .hover(s => s.bg(t.hover)).cursor_pointer().tooltip(`${STAGES[stage]} / ${r.name}\n${r.context}\n${statusText(r.status)}`)
            .on_click((_e, cx) => { this.stage = stage; this.selected[stage] = r.key; run(r.command, r.args); cx.notify(); })
            .child(h_flex().min_w(0).gap(6).items_center()
              .child(div().flex_none().text_color(color).child(r.active ? "◆" : "◇"))
              .child(div().flex_1().min_w(0).truncate().font_semibold().child(r.name)))
            .child(div().truncate().text_size(10).text_color(t.muted).child(r.context))
            .child(div().truncate().text_size(11).text_color(t[r.status] ?? t.muted).child(statusText(r.status))))))
        .child(h_flex().h(22).flex_none().gap(6).items_center()
          .child(button(`prev-${stage}`, "‹", (_e, cx) => this.moveItem(stage, -1, groups, cx)))
          .child(div().text_size(10).text_color(t.muted).child(`${rows.length ? at + 1 : 0}/${rows.length}`))
          .child(button(`next-${stage}`, "›", (_e, cx) => this.moveItem(stage, 1, groups, cx))));
    };
    const connector = (id, working) => h_flex().id(id).w(36).h_full().flex_none().items_center().text_color(t.accent)
      .child(div().relative().w(26).h(8).overflow_hidden()
        .child(div().absolute().left(0).top(3).w_full().border_b(1).border_color(t.accent))
        .when(working, el => el.child(div().absolute().left(0).top(2).w(8).h(3).rounded_full().bg(t.accent)
          .loop("left", { from: 0, to: 18, period: 850, easing: "linear" }))))
      .child(div().text_size(18).child("→"));
    return v_flex().id("neon-map-root").size_full().min_w(0).min_h(0).p(8).gap(6).text_size(12).text_color(t.foreground)
      .track_focus(this.handle).border(1).border_color(this.handle.is_focused() ? t.accent : t.border).rounded(4)
      .on_size_change((size, cx) => { if (size.width !== this.size.width || size.height !== this.size.height) { this.size = size; cx.notify(); } })
      .on_mouse_down("left", (_e, cx) => { this.handle.focus(); cx.notify(); })
      .on_key_down((e, cx) => this.key(e, cx, groups))
      .child(h_flex().h(26).flex_none().min_w(0).gap(8).items_center()
        .child(div().flex_1().min_w(0).truncate().font_semibold().text_color(t.accent).child(narrow ? "LIVE PATH" : "LIVE MAP / Spaces → tabs → agents"))
        .child(button("return-main", "Herdr / main", () => run("layout.switch", { name: "main" }))))
      .child(h_flex().h(22).flex_none().min_w(0).gap(5).items_center().children(STAGES.map((label, i) =>
        button(`stage-${i}`, narrow ? `${i + 1} ${label}` : `${i + 1} ${label}${i < 2 ? " →" : ""}`, (_e, cx) => { this.stage = i; cx.notify(); })
          .bg(this.stage === i ? t.selected : t.chrome).border_color(this.stage === i ? t.accent : t.border))))
      .child(h_flex().h(Math.max(90, this.size.height - 96)).min_w(0).flex_none().gap(6)
        .children(narrow ? [lane(this.stage)] : [lane(0), connector("spaces-to-tabs", flow[0]), lane(1), connector("tabs-to-agents", flow[1]), lane(2)]))
      .child(div().h(14).flex_none().truncate().text_size(10).text_color(t.muted)
        .tooltip("Arrows: ←→ stage, ↑↓ node; Home/End; PgUp/PgDn pages; Enter/Space open; Esc terminal; M main. Child stages show the active parent, not the unopened keyboard candidate.")
        .child(`${unavailable ? `${unavailable} machine(s) loading / unavailable · ` : ""}←→ stage · ↑↓ node · Enter open · PgUp/PgDn · Esc terminal · M main`));
  }
}
