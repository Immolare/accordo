/* ============================================================
   Accordo — Codes de partage d'accordages
   Classe statique. Format : G|B + nb cordes + paires
   note-octave (dièses) + ":" + nom brut (UTF-8).
   Ex. G6C#2G#2C#3F#3A#3D#4:Métal
   Le nom est stocké tel quel dans le code ; c'est url() qui
   l'encode une seule fois pour le fragment d'URL.
   Dépend de : Music.
   ============================================================ */
"use strict";

class ShareCode {
  // Lien de partage canonique. Le code est entièrement encodé : les dièses
  // (#) et les % du nom casseraient le fragment d'URL sinon.
  static BASE = "https://accordo.tools/";

  static generate(instrument, notes, name) {
    const instChar = instrument === "guitar" ? "G" : "B";
    const noteStr = notes.map(m => {
      const { noteIdx, oct } = Music.midiToNoteOctave(m);
      return Music.NOTES[noteIdx] + oct;
    }).join("");
    // Le nom est stocké brut (UTF-8). url() applique encodeURIComponent une
    // seule fois sur l'ensemble du code, produisant un lien propre et court.
    return instChar + notes.length + noteStr + ":" + name;
  }

  static url(code) {
    return ShareCode.BASE + "#" + encodeURIComponent(code);
  }

  // Accepte indifféremment un code brut, un code encodé ou un lien complet.
  static extract(text) {
    let s = String(text || "").trim();
    const h = s.indexOf("#");
    if (h !== -1 && /^https?:\/\/|^accordo\.tools/i.test(s)) s = s.slice(h + 1);
    // Variante décodée essayée en premier : un code encodé pour URL peut
    // aussi parser « par accident » en perdant le nom (%3A non reconnu)
    try {
      const dec = decodeURIComponent(s);
      if (dec !== s && ShareCode.parse(dec)) return dec;
    } catch (_) {}
    return s;
  }

  // Version lisible d'un code pour l'affichage dans l'appli.
  // Depuis la suppression du double-encodage, le nom est déjà brut dans
  // le code généré. readable() reste utile pour les anciens codes encore
  // présents en localStorage (nom URL-encodé) : il les normalise à la volée.
  static readable(code) {
    const sep = code.indexOf(":");
    if (sep === -1) return code;
    const namePart = code.slice(sep + 1);
    // Pas de % dans le nom → déjà brut, pas besoin de décoder
    if (!namePart.includes("%")) return code;
    try { return code.slice(0, sep + 1) + decodeURIComponent(namePart); }
    catch (_) { return code; }
  }

  // -> { instrument, notes, name } ou null si invalide
  static parse(code) {
    if (!code || typeof code !== "string") return null;
    let i = 0;
    const ch = code[i];
    if (ch !== "G" && ch !== "B") return null;
    const instrument = ch === "G" ? "guitar" : "bass";
    i++;
    let countStr = "";
    while (i < code.length && /[0-9]/.test(code[i])) { countStr += code[i]; i++; }
    const count = parseInt(countStr, 10);
    if (isNaN(count) || count < 1 || count > 20) return null;
    const notes = [];
    for (let j = 0; j < count; j++) {
      if (i >= code.length) return null;
      const letter = code[i].toUpperCase();
      if (!/[A-G]/.test(letter)) return null;
      i++;
      let sharp = false;
      if (i < code.length && code[i] === "#") { sharp = true; i++; }
      if (i >= code.length || !/[0-9]/.test(code[i])) return null;
      const oct = parseInt(code[i], 10);
      i++;
      const noteName = letter + (sharp ? "#" : "");
      const noteIdx = Music.NOTES.indexOf(noteName);
      if (noteIdx === -1) return null;
      notes.push(Music.noteOctaveToMIDI(noteIdx, oct));
    }
    let name = "";
    if (i < code.length && code[i] === ":") {
      i++;
      const rawName = code.slice(i);
      // Compatibilité avec les anciens codes (nom URL-encodé) : si le nom
      // contient des % on tente un décodage, sinon on garde tel quel.
      if (rawName.includes("%")) {
        try { name = decodeURIComponent(rawName); } catch (_) { name = rawName; }
      } else {
        name = rawName;
      }
      name = name.slice(0, 80);
    }
    return { instrument, notes, name };
  }
}
