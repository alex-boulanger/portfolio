// Win9x icons from public/os/png. Most come as a pair, `<name>-0.png` (32px)
// and `<name>-1.png` (16px); a few ship one 32px file, drawn at 16px when
// asked for small.
//
// Kept unused, for apps to come: cd_audio_cd, cd_audio_cd_a, ssstars_100,
// calculator, game_freecell, game_hearts, help_book_big, mailbox_world,
// telnet_telnet, image_old_jpeg, camera_vid, time_and_date, multimedia,
// keyboard, tree.

const SINGLE = new Set(['decpsmw4_bubbleicon', 'recycle_bin_file', 'start_menu_shortcuts']);

export const iconSrc = (name: string, size: 16 | 32 = 32) =>
	SINGLE.has(name) ? `/os/png/${name}.png` : `/os/png/${name}-${size === 32 ? 0 : 1}.png`;

/** The icon each window shows in the taskbar and Start menu, by window id. */
export const WINDOW_ICONS: Record<string, string> = {
	about: 'notepad_file',
	writing: 'directory_open_cool',
	type: 'font_tt',
	'scratch-card': 'game_solitaire',
	minesweeper: 'game_mine_1',
	'bubble-wrap': 'decpsmw4_bubbleicon',
	paint: 'paint_old',
	bryce: 'kodak_imaging',
	defrag: 'defragment',
	trash: 'recycle_bin_file',
};

export const TRASH_ICONS = { empty: 'recycle_bin_file', full: 'recycle_bin_full_cool' };
