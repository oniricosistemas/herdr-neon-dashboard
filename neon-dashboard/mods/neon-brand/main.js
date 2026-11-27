import { View, div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { theme, run, window, shared, setShared, layout } from "herdr";

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", {
    id: "sidebar",
    px: narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44
  });
}

export default class NeonBrand extends View {
  button(id, label, action) {
    const t = theme();
    return div().id(id).size(26).flex_none().flex().items_center().justify_center().rounded(6)
      .text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(action).child(label);
  }

  render() {
    const t = theme();
    const collapsed = narrow();
    return h_flex().size_full().bg(t.chrome).pl(6).pr(6).gap(4).items_center()
      .when(window()?.platform === "macos" && !window()?.fullscreen && !collapsed, el => el.pl(76))
      .when(!collapsed, el => el.child(
        h_flex().flex_1().min_w(0).items_center()
          .child(div().w(88).h(14).tooltip("DestorDev").child(image("mods/neon-brand/logo.svg").w(88).h(14)))
      ))
      .when(!collapsed, el => el.child(this.button(
        "search",
        svg("mods/workspace-chrome/search.svg").size(15),
        () => run("mod.open", { name: "picker" })
      )))
      .when(!(collapsed && window()?.platform === "macos"), el => el.child(this.button(
        "sidebar-toggle",
        svg("mods/workspace-chrome/sidebar.svg").size(15),
        toggleSidebar
      )));
  }
}
