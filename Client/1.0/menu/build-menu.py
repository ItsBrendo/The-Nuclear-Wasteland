"""Writes the FancyMenu layouts, options and artwork list for the main menu.

Usage: python build-menu.py
Edit positions and texts here, or in the game's layout editor (see README.md). Running this again
replaces the layout files in overrides/config/fancymenu/customization.
"""
import re, shutil, uuid
from pathlib import Path

here = Path(__file__).resolve().parent
fm = here.parent / "overrides/config/fancymenu"
ASSET = "[source:local]/config/fancymenu/assets/"
SERVER_LINK = "https://url-shortener.curseforge.com/lkZBi"
DISCORD = "https://discord.gg/Aypc8qc7Cb"
BUGS = "https://github.com/ItsBrendo/The-Nuclear-Wasteland-Issues/issues/new/choose"
NEWLINE = "%%!serialized_property_newline!%%"
STAMP = "1798408800000"

uid = lambda name: str(uuid.uuid5(uuid.NAMESPACE_URL, "tnw-menu/" + name))
block = lambda kind, props: kind + " {\n" + "".join(f"  {k} = {v}\n" for k, v in props) + "}\n"
rand = lambda file, seconds: '{"placeholder":"randomtext","values":{"source":"/config/fancymenu/assets/%s","interval":"%s"}}' % (file, seconds)


def requirement(name, key, rules=()):
    """rules: (requirement id, "if" or "if_not", value)"""
    c = uid(name + key)
    ids = [uid(f"{name}{key}{i}") for i in range(len(rules))]
    out = [(f"[loading_requirement_container_meta:{c}]", "[groups:][instances:" + "".join(i + ";" for i in ids) + "]")]
    out += [(f"[loading_requirement:{r}][requirement_mode:{m}][req_id:{i}]", v) for (r, m, v), i in zip(rules, ids)]
    return c, out


def element(kind, name, anchor, x, y, w, h, props=(), rules=(), stretch="", tag="element", opacity=1.0):
    c, req = requirement(name, "visible", rules)
    return block(tag, [
        ("element_type", kind), ("instance_identifier", name if tag == "vanilla_button" else uid(name)),
        ("custom_element_layer_name", name), ("anchor_point", anchor), ("x", x), ("y", y), ("width", w), ("height", h),
        ("stretch_x", str("x" in stretch).lower()), ("stretch_y", str("y" in stretch).lower()), ("stay_on_screen", "false"),
        ("base_opacity", opacity), ("appearance_delay", "no_delay"), ("fade_in_v2", "no_fading"), ("fade_out", "no_fading"),
        ("element_loading_requirement_container_identifier", c), *req, *props])


def image(name, file, *a, **k):
    return element("image", name, *a, props=[("source", ASSET + file), ("repeat_texture", "false"), ("image_tint", "#FFFFFF")], **k)


def text(name, source, *a, color="#E7C98A", scale=1.0, border=2, **k):
    return element("text_v2", name, *a, props=[
        ("source", source), ("source_mode", "direct"), ("base_color", color), ("scale", scale), ("shadow", "true"),
        ("text_border", border), ("line_spacing", 2), ("auto_line_wrapping", "true"), ("enable_scrolling", "false"),
        ("interactable", "false"), ("parse_markdown", "true")], **k)


centered = lambda s: "^^^" + NEWLINE + s + NEWLINE + "^^^"


def button(name, file, action, value, *a, rules=(), **k):
    b, act = uid(name + "block"), uid(name + "action")
    active, req = requirement(name, "active")
    return element("custom_button", name, *a, rules=rules, props=[
        ("button_element_executable_block_identifier", b),
        (f"[executable_action_instance:{act}][action_type:{action}]", value),
        (f"[executable_block:{b}][type:generic]", f"[executables:{act};]"),
        ("backgroundnormal", f"{ASSET}{file}.png"), ("backgroundhovered", f"{ASSET}{file}_hover.png"),
        # Without its own inactive picture, a button inherits the nine-slice stretching of the small ones.
        ("background_texture_inactive", f"{ASSET}{file}.png"),
        ("hoversound", ASSET + "hover.ogg"), ("clicksound", ASSET + "click.ogg"),
        ("label", ""), ("navigatable", "true"), ("widget_active_state_requirement_container_identifier", active), *req,
        ("is_template", "false")], **k)


def still(file):
    return block("menu_background", [("instance_identifier", uid(file)), ("background_type", "image"), ("image_path", ASSET + file),
        ("slide", "false"), ("repeat_texture", "false"), ("parallax", "false"), ("show_background", "true")])


def scene(calm):
    """The animated scene. If a graphics driver can't run it, the still picture behind it shows instead."""
    code = f"#define CALM {int(calm)}\n" + (here / "scene.glsl").read_text()
    return block("menu_background", [("instance_identifier", uid(f"scene{calm}")), ("background_type", "glsl"),
        ("inline_shader_source", code.strip().replace("\n", NEWLINE)), ("compile_mode", "shadertoy"),
        ("show_compile_errors", "false"), ("enable_blending", "true"), ("use_input", "true"), ("mouse_position_requires_hold", "false"),
        ("ichannel_0_source", ASSET + ("scene_soft.jpg" if calm else "scene.jpg")), ("ichannel_1_source", ASSET + "scene_data.png"),
        ("ichannel_2_source", ASSET + "noise.png"), *[(f"image_ichannel{i}_input", f"resource{i}") for i in range(3)], ("show_background", "true")])


def layout(file, screen, parts, index=0, scale=None, whitelist=(), rules=(), behind=False):
    c, req = requirement(file, "layout", rules)
    meta = [("identifier", screen), ("render_custom_elements_behind_vanilla", str(behind).lower()), ("last_edited_time", STAMP),
            ("is_enabled", "true"), ("randommode", "false"), ("randomgroup", 1), ("randomonlyfirsttime", "false"), ("layout_index", index)]
    if whitelist: meta.append(("universal_layout_whitelist", "".join(s + ";" for s in whitelist)))
    head = [block("layout-meta", meta + req)]
    if scale:
        head += [block("customization", [("action", "setscale"), ("scale", scale)]),
                 block("customization", [("action", "autoscale"), ("basewidth", 2560), ("baseheight", 1440)])]
    head += [block("customization", [("action", "backgroundoptions"), ("keepaspectratio", "true")]),
             block("scroll_list_customization", [("preserve_scroll_list_header_footer_aspect_ratio", "true"),
                ("render_scroll_list_header_shadow", "true"), ("render_scroll_list_footer_shadow", "true"),
                ("show_screen_background_overlay_on_custom_background", "false"), ("apply_vanilla_background_blur", "false")])]
    (fm / "customization" / file).write_text("type = fancymenu_layout\n\n" + "\n".join(head + parts), newline="\n")


hide = lambda name: element("vanilla_button", name, "vanilla", 0, 0, 20, 20, props=[("is_hidden", "true")], tag="vanilla_button")
MC = "net.minecraft.client.gui.screens."

for old in (fm / "customization").glob("*.txt"): old.unlink()

# ---- Title screen, laid out on a 1280 x 720 canvas that scales with the window
last_world = ("fancymenu_visibility_requirement_is_text", "if_not",
    '["mode":"equals","text":"{"placeholder":"last_world_server","values":{"type":"both","full_world_path":"true"}}","compare_with":""]$')
X, W = 54, 300
layout("title_screen_layout.txt", "title_screen", [
    still("still.jpg"), scene(False),
    image("logo", "logo.png", "top-left", X + 24, 26, 252, 198),
    button("continue", "btn_continue", "join_last_world", "", "top-left", X, 250, W, 44, rules=[last_world]),
    button("singleplayer", "btn_singleplayer", "opengui", "select_world_screen", "top-left", X, 300, W, 44),
    button("multiplayer", "btn_multiplayer", "opengui", "join_multiplayer_screen", "top-left", X, 350, W, 44),
    button("options", "btn_options", "opengui", "options_screen", "top-left", X, 402, 96, 28),
    button("mods", "btn_mods", "opengui", "net.minecraftforge.client.gui.ModListScreen", "top-left", X + 102, 402, 96, 28),
    button("quit", "btn_quit", "quitgame", "", "top-left", X + 204, 402, 96, 28),
    button("server", "btn_server", "openlink", SERVER_LINK, "bottom-left", X, -66, 200, 38),
    # Scale 4/3 makes the game font land on whole pixels at 1080p.
    image("radio panel", "panel.png", "top-right", -344, 24, 320, 96),
    text("radio title", "RADIO 86.2 MHz", "top-right", -335, 28, 186, 26, color="#B6F03C", scale=4 / 3, border=4),
    text("radio signal", "WEAK SIGNAL", "top-right", -133, 28, 106, 26, color="#FFA014", scale=4 / 3, border=4),
    text("radio line", rand("radio.txt", 14), "top-right", -335, 47, 304, 48, color="#E7D9A8", scale=4 / 3, border=4),
    text("radio dose", "Dose rate " + rand("dose.txt", 2) + " mSv/h", "top-right", -335, 92, 206, 26, color="#8FB040", scale=4 / 3, border=4),
    button("discord", "btn_discord", "openlink", DISCORD, "bottom-right", -244, -50, 110, 22),
    button("bugs", "btn_bugs", "openlink", BUGS, "bottom-right", -128, -50, 110, 22),
    *[hide(n) for n in ("minecraft_logo_widget", "minecraft_splash_widget", "minecraft_branding_widget", "minecraft_realms_notification_icons_widget",
        "376346",  # Quark's settings button, still in the pause menu
       
        "mc_titlescreen_singleplayer_button", "mc_titlescreen_multiplayer_button", "mc_titlescreen_realms_button", "forge_titlescreen_mods_button",
        "mc_titlescreen_options_button", "mc_titlescreen_quit_button", "mc_titlescreen_language_button", "mc_titlescreen_accessibility_button")],
], scale=2.0)

# ---- Every other screen opened from the menu. Inside a world these stay see-through, as in vanilla.
# Not the server list (JoinMultiplayerScreen): FancyMenu 3.9.0 takes the background away while the
# game still handles the click, so a double-click on a LAN game crashed.
MENUS = [MC + s for s in """worldselection.SelectWorldScreen worldselection.CreateWorldScreen worldselection.EditWorldScreen
worldselection.EditGameRulesScreen worldselection.ExperimentsScreen worldselection.ConfirmExperimentalFeaturesScreen
multiplayer.SafetyScreen multiplayer.WarningScreen DirectJoinServerScreen EditServerScreen
OptionsScreen AccessibilityOptionsScreen ChatOptionsScreen LanguageSelectScreen MouseSettingsScreen OnlineOptionsScreen
SkinCustomizationScreen SoundOptionsScreen VideoSettingsScreen controls.ControlsScreen controls.KeyBindsScreen packs.PackSelectionScreen
CreditsAndAttributionScreen telemetry.TelemetryInfoScreen ConfirmScreen ConfirmLinkScreen BackupConfirmScreen AlertScreen ErrorScreen
DisconnectedScreen DatapackLoadFailureScreen""".split()] + [
    "net.minecraftforge.client.gui.ModListScreen", "com.blamejared.controlling.client.NewKeyBindsScreen",
    "org.embeddedt.embeddium.gui.EmbeddiumVideoOptionsScreen", "me.jellysquid.mods.sodium.client.gui.SodiumOptionsGUI",
    "com.bisecthosting.mods.bhmenu.modules.servercreatorbanner.screens.BHOrderScreen"]
outside = [("fancymenu_loading_requirement_is_world_loaded", "if_not", "")]
layout("menus_layout.txt", "%fancymenu:universal_layout%", [still("still_calm.jpg"), scene(True)], index=-10, whitelist=MENUS, rules=outside)

# ---- Loading screens
LOADING = [MC + s for s in "GenericDirtMessageScreen GenericWaitingScreen ProgressScreen ReceivingLevelScreen ConnectScreen".split()]
tip = [text("tip heading", centered("SURVIVAL NOTES"), "bottom-centered", -170, -64, 340, 18, color="#FFD60A"),
       text("tip", centered(rand("tips.txt", 7)), "bottom-centered", -170, -50, 340, 34, color="#E7D9A8")]
layout("loading_layout.txt", "%fancymenu:universal_layout%", [still("still_calm.jpg"), scene(True),
    image("loading logo", "logo.png", "top-centered", -38, 5, 76, 60), *tip], index=-9, whitelist=LOADING)
layout("level_loading_layout.txt", "level_loading_screen", [still("still_calm.jpg"), scene(True),
    image("loading logo", "logo.png", "mid-centered", -70, -114, 140, 110),
    text("loading heading", centered("ENTERING THE WASTELAND"), "mid-centered", -130, 1, 260, 18, color="#FFD60A"),
    element("progress_bar", "loading bar", "mid-centered", -110, 18, 220, 12, props=[
        ("bar_texture", ASSET + "bar_fill.png"), ("background_texture", ASSET + "bar_back.png"), ("background_nine_slice", "true"),
        ("bar_nine_slice", "false"), ("direction", "right"), ("value_mode", "percentage"), ("smooth_filling_animation", "true"),
        ("progress_source", '{"placeholder":"world_load_progress"}')]),
    text("loading percent", centered('{"placeholder":"world_load_progress"}%'), "mid-centered", -40, 31, 80, 18), *tip,
    hide("chunks"), hide("percentage")])

# ---- Pause and death
layout("pause_layout.txt", "pause_screen", [image("pause shade", "shade_pause.png", "top-left", 0, 0, 100, 100, stretch="xy"),
    image("pause strip", "shade_strip.png", "bottom-left", 0, -62, 100, 62, stretch="x"),
    text("tip heading", centered("SURVIVAL NOTES"), "bottom-centered", -170, -37, 340, 18, color="#FFD60A"),
    text("tip", centered(rand("tips.txt", 12)), "bottom-centered", -170, -25, 340, 25, color="#E7D9A8")], behind=True)
layout("death_layout.txt", "death_screen", [image("death shade", "death.png", "top-left", 0, 0, 100, 100, stretch="xy"),
    text("death heading", centered("THE WASTELAND CLAIMED YOU"), "top-centered", -200, 54, 400, 26, color="#FF7A2A", scale=2.0),
    text("last words", centered(rand("death.txt", 600)), "bottom-centered", -170, -64, 340, 18, color="#E7B98A"),
    hide("death_screen_title")], behind=True)

screens = MENUS + LOADING + [MC + s for s in ("TitleScreen", "LevelLoadingScreen", "PauseScreen", "DeathScreen")]
screens.append("de.keksuccino.drippyloadingscreen.customization.DrippyOverlayScreen")
(fm / "customizablemenus.txt").write_text("type = customizablemenus\n\n" + "\n".join(s + " {\n}\n" for s in screens), newline="\n")

# ---- Buttons, sliders, sounds and music used everywhere
P = lambda f: ASSET + f
options = {
    "global_button_background_normal": P("ui_button.png"), "global_button_background_hover": P("ui_button_hover.png"),
    "global_button_background_inactive": P("ui_button_off.png"), "global_button_background_nine_slice": "true",
    "global_button_label_base_color": "#F2DFA6", "global_button_label_hover_color": "#FFF6C8", "global_button_click_sound": P("click.ogg"),
    "global_slider_background": P("ui_slider.png"), "global_slider_background_nine_slice": "true",
    "global_slider_handle_normal": P("ui_handle.png"), "global_slider_handle_hover": P("ui_handle_hover.png"),
    "global_slider_handle_inactive": P("ui_handle_off.png"), "global_slider_handle_nine_slice": "true",
    "global_slider_label_base_color": "#F2DFA6", "global_slider_label_hover_color": "#FFF6C8",
    "global_menu_background_texture": P("wall.png"), "global_menu_music_tracks": P("ashes.ogg"),
    "preload_resources": "%!source_end!%".join(P(f) for f in ("scene.jpg", "scene_soft.jpg", "scene_data.png", "noise.png", "still.jpg")) + "%!source_end!%",
}
path = fm / "options.txt"; s = path.read_text()
for k, v in options.items():
    s, n = re.subn(rf"(?m)^(\w:{k} = ').*(';)$", lambda m: m[1] + v + m[2], s); assert n == 1, k
path.write_text(s, newline="\n")
for f in (here / "text").glob("*.txt"): shutil.copy(f, fm / "assets" / f.name)
print("Wrote", len(list((fm / "customization").glob("*.txt"))), "layouts")
