/* The celebrities to choose from. Add one: put a square picture in photos/ and a line here. No "by": the photographer is not known, so clear it before the game goes public. */
const STARS = [
  {"id": "sarkodie", "name": "Sarkodie", "kind": "Music", "src": "photos/sarkodie.jpg", "by": ""},
  {"id": "shatta-wale", "name": "Shatta Wale", "kind": "Music", "src": "photos/shatta-wale.jpg", "by": "Kofi Amoakoh", "lic": "CC BY-SA 4.0", "licUrl": "https://creativecommons.org/licenses/by-sa/4.0", "page": "https://commons.wikimedia.org/wiki/File:ShataWale_(cropped).svg"},
  {"id": "stonebwoy", "name": "Stonebwoy", "kind": "Music", "src": "photos/stonebwoy.jpg", "by": "Gilbertasante1234", "lic": "CC BY-SA 4.0", "licUrl": "https://creativecommons.org/licenses/by-sa/4.0", "page": "https://commons.wikimedia.org/wiki/File:Stonebwoy_Burniton.JPG"},
  {"id": "black-sherif", "name": "Black Sherif", "kind": "Music", "src": "photos/black-sherif.jpg", "by": "Oppong Ashmond", "lic": "CC BY-SA 4.0", "licUrl": "https://creativecommons.org/licenses/by-sa/4.0", "page": "https://commons.wikimedia.org/wiki/File:Black_Sherif_in_Virginia.jpg"},
  {"id": "kidi", "name": "KiDi", "kind": "Music", "src": "photos/kidi.jpg", "by": "Owula kpakpo", "lic": "CC BY-SA 4.0", "licUrl": "https://creativecommons.org/licenses/by-sa/4.0", "page": "https://commons.wikimedia.org/wiki/File:Kidi_at_3_Music_Awards_22_44.jpg"},
  {"id": "kuami-eugene", "name": "Kuami Eugene", "kind": "Music", "src": "photos/kuami-eugene.jpg", "by": ""},
  {"id": "becca", "name": "Becca", "kind": "Music", "src": "photos/becca.jpg", "by": ""},
  {"id": "asamoah-gyan", "name": "Asamoah Gyan", "kind": "Sport", "src": "photos/asamoah-gyan.jpg", "by": "Puma", "lic": "CC BY 3.0", "licUrl": "https://creativecommons.org/licenses/by/3.0", "page": "https://commons.wikimedia.org/wiki/File:Asamoah_Gyan_(2014).jpg"},
  {"id": "antoine-semenyo", "name": "Antoine Semenyo", "kind": "Sport", "src": "photos/antoine-semenyo.jpg", "by": "Bryan Berlin / WikiPortraits", "lic": "CC BY-SA 4.0", "licUrl": "https://creativecommons.org/licenses/by-sa/4.0", "page": "https://commons.wikimedia.org/wiki/File:Antoine_Semenyo_England_v_Ghana_23_June_2026-209.jpg"},
  {"id": "mohammed-kudus", "name": "Mohammed Kudus", "kind": "Sport", "src": "photos/mohammed-kudus.jpg", "by": ""},
  {"id": "nana-ama-mcbrown", "name": "Nana Ama McBrown", "kind": "Screen", "src": "photos/nana-ama-mcbrown.jpg", "by": ""},
  {"id": "jackie-appiah", "name": "Jackie Appiah", "kind": "Screen", "src": "photos/jackie-appiah.jpg", "by": ""},
  {"id": "nadia-buari", "name": "Nadia Buari", "kind": "Screen", "src": "photos/nadia-buari.jpg", "by": ""},
  {"id": "joselyn-dumas", "name": "Joselyn Dumas", "kind": "Screen", "src": "photos/joselyn-dumas.jpg", "by": "Ameyaw Debrah", "lic": "CC BY 3.0", "licUrl": "https://creativecommons.org/licenses/by/3.0", "page": "https://commons.wikimedia.org/wiki/File:Jocelyn_Dumas_(cropped).jpg"},
  {"id": "majid-michel", "name": "Majid Michel", "kind": "Screen", "src": "photos/majid-michel.jpg", "by": "Ameyaw Debrah", "lic": "CC BY 3.0", "licUrl": "https://creativecommons.org/licenses/by/3.0", "page": "https://commons.wikimedia.org/wiki/File:Majid_Michael_(cropped).jpg"},
  {"id": "ama-burland", "name": "Ama Burland", "kind": "Online", "src": "photos/ama-burland.jpg", "by": ""},
  {"id": "gisela-amponsah", "name": "Gisela Amponsah", "kind": "Online", "src": "photos/gisela-amponsah.jpg", "by": ""},
  {"id": "quecy-official", "name": "Quecy Official", "kind": "Online", "src": "photos/quecy-official.jpg", "by": ""},
  {"id": "cheddar", "name": "Cheddar", "kind": "Leaders", "src": "photos/cheddar.jpg", "by": ""},
  {"id": "john-mahama", "name": "John Mahama", "kind": "Leaders", "src": "photos/john-mahama.jpg", "by": "Cabinet Public Relations Office, Japan", "lic": "CC BY 4.0", "licUrl": "https://creativecommons.org/licenses/by/4.0", "page": "https://commons.wikimedia.org/wiki/File:John_Mahama_in_Yokohama_(cropped).jpg"},
  {"id": "nana-akufo-addo", "name": "Nana Akufo-Addo", "kind": "Leaders", "src": "photos/nana-akufo-addo.jpg", "by": "Lula Oficial", "lic": "CC BY-SA 2.0", "licUrl": "https://creativecommons.org/licenses/by-sa/2.0", "page": "https://commons.wikimedia.org/wiki/File:Nana_Akufo-Addo_in_September_2024.jpg"},
  {"id": "john-kufuor", "name": "John Agyekum Kufuor", "kind": "Leaders", "src": "photos/john-kufuor.jpg", "by": "U.S. Embassy Ghana", "lic": "Public domain", "licUrl": "", "page": "https://commons.wikimedia.org/wiki/File:Kufour_2021_(profile).jpg"},
  {"id": "kwame-nkrumah", "name": "Kwame Nkrumah", "kind": "Leaders", "src": "photos/kwame-nkrumah.jpg", "by": ""},
  {"id": "kofi-annan", "name": "Kofi Annan", "kind": "Leaders", "src": "photos/kofi-annan.jpg", "by": ""}
];
const DEFAULT_PICS = {"green": "black-sherif", "blue": "joselyn-dumas", "red": "asamoah-gyan", "yellow": "becca", "centre": "kwame-nkrumah"};
