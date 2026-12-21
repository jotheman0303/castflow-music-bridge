// Fixed list of Music Assistant speakers in Home Assistant.
// The Home Assistant webhook automation only accepts these entity ids, so add new
// speakers both here and in that automation's `allowed_players` list.

export type Speaker = { id: string; name: string };

export const SPEAKERS: Speaker[] = [
  { id: "media_player.alles_behalve_sb_wk", name: "Alles behalve SB WK" },
  { id: "media_player.alles_in_huis_2", name: "Alles in huis" },
  { id: "media_player.badkamer_3", name: "Badkamer" },
  { id: "media_player.buiten_2", name: "Buiten" },
  { id: "media_player.hk_citation_one_cac12f_2", name: "Christians Kamer" },
  { id: "media_player.garage_3", name: "Garage" },
  { id: "media_player.keuken_3", name: "Keuken" },
  { id: "media_player.slaapkamer_3", name: "Slaapkamer" },
  { id: "media_player.stevie", name: "Stevie (1)" },
  { id: "media_player.stevie_2", name: "Stevie (2)" },
  { id: "media_player.studeerkamer_2", name: "Studeerkamer" },
  { id: "media_player.the_freestyle", name: "The Freestyle" },
  { id: "media_player.woonkamer_2", name: "Woonkamer (2)" },
  { id: "media_player.woonkamer_3", name: "Woonkamer (3)" },
  { id: "media_player.woonkamer_en_keuken_2", name: "Woonkamer en Keuken" },
  { id: "media_player.hk_citation_multibeam_1100_4299_2", name: "Woonkamer - Soundbar" },
];
