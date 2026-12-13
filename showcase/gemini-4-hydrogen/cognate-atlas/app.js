(() => {
  "use strict";

  const STORAGE_KEYS = {
    discovered: "gemini-4-hydrogen:cognate-atlas:discovered",
    bookmarks: "gemini-4-hydrogen:cognate-atlas:bookmarks",
    audio: "gemini-4-hydrogen:cognate-atlas:audio"
  };

  const LANG_META = {
    EN: { name: "English", branch: "Germanic", tone: 523.25 },
    DE: { name: "German", branch: "Germanic", tone: 587.33 },
    LA: { name: "Latin", branch: "Italic", tone: 659.25 },
    FR: { name: "French", branch: "Italic", tone: 698.46 },
    GRC: { name: "Ancient Greek", branch: "Hellenic", tone: 783.99 },
    SA: { name: "Sanskrit", branch: "Indo-Iranian", tone: 880.0 },
    FA: { name: "Persian", branch: "Indo-Iranian", tone: 987.77 },
    PGMC: { name: "Proto-Germanic", branch: "Germanic", tone: 493.88 },
    OE: { name: "Old English", branch: "Germanic", tone: 523.25 },
    LIVE: { name: "Wiktionary", branch: "Etymology", tone: 659.25 }
  };

  /**
   * 16 deeply researched Proto-Indo-European roots & 120+ cognates.
   */
  const PIE_ROOTS = [
    {
      id: "ph2ter",
      pie: "*ph₂tḗr",
      ascii: "ph2ter",
      gloss: "father",
      domain: "Kinship",
      pgmc: "*fadēr",
      essay:
        "One of the most conserved kinship terms across the Indo-European family. In Proto-Germanic, initial *p shifted to *f via Grimm's Law (*fadēr), yielding English father and German Vater, while medial *t voiced via Verner's Law. Meanwhile, Latin pater and Greek patḗr kept the original voiceless *p—later re-entering English through learned borrowings such as paternal.",
      grimmTag: "p → f",
      cognates: [
        { id: "ph2ter-en-father", lang: "EN", word: "father", ipa: "/ˈfɑːðər/", relation: "grimm", shift: "p → f", note: "Inherited via Old English fæder; initial *p shifted to f under Grimm's Law." },
        { id: "ph2ter-en-paternal", lang: "EN", word: "paternal", ipa: "/pəˈtɜːrnəl/", relation: "loan", shift: "via Latin", note: "15th-century borrowing from Latin paternus, preserving original PIE *p." },
        { id: "ph2ter-de-vater", lang: "DE", word: "Vater", ipa: "/ˈfaːtɐ/", relation: "grimm", shift: "p → f", note: "Inherited Germanic cognate; spelled with V but pronounced /f/." },
        { id: "ph2ter-la-pater", lang: "LA", word: "pater", ipa: "/ˈpa.ter/", relation: "inherited", shift: "keeps *p", note: "Preserves PIE voiceless bilabial *p and the *-tēr kinship suffix." },
        { id: "ph2ter-fr-pere", lang: "FR", word: "père", ipa: "/pɛʁ/", relation: "inherited", shift: "Latin patrem", note: "Regular Romance evolution from Latin accusative patrem with medial lenition." },
        { id: "ph2ter-grc-pater", lang: "GRC", word: "πατήρ (patḗr)", ipa: "/pa.tɛ̌ːr/", relation: "inherited", shift: "keeps *p", note: "Direct Hellenic reflex; source of English patriarch and patriot." },
        { id: "ph2ter-sa-pitr", lang: "SA", word: "पितृ (pitṛ́)", ipa: "/pi.tŕ̩/", relation: "inherited", shift: "*h₂ → i", note: "Laryngeal *h₂ vocalized to short i in Indo-Iranian." },
        { id: "ph2ter-fa-pedar", lang: "FA", word: "پدر (pedar)", ipa: "/peˈdær/", relation: "inherited", shift: "Old Persian pitā", note: "Western Iranian cognate preserving initial p- and voiced intervocalic -d-." }
      ]
    },
    {
      id: "meh2ter",
      pie: "*méh₂tēr",
      ascii: "meh2ter",
      gloss: "mother",
      domain: "Kinship",
      pgmc: "*mōdēr",
      essay:
        "Built with the same archaic *-tēr kinship suffix as *ph₂tḗr. Because *m is a nasal rather than a stop, it did not undergo Grimm's Law, leaving initial m- intact from Dublin to Delhi. The medial *h₂ colored and lengthened the preceding vowel into *mā- in Latin, Sanskrit, and Persian, and *mō- in Proto-Germanic.",
      grimmTag: "Verner: t → ð",
      cognates: [
        { id: "meh2ter-en-mother", lang: "EN", word: "mother", ipa: "/ˈmʌðər/", relation: "inherited", shift: "t → ð (Verner)", note: "From Old English mōdor; medial d softened to th /ð/ in early Modern English." },
        { id: "meh2ter-en-maternal", lang: "EN", word: "maternal", ipa: "/məˈtɜːrnəl/", relation: "loan", shift: "via Latin", note: "Borrowed from Latin māternus, pairing with native mother." },
        { id: "meh2ter-de-mutter", lang: "DE", word: "Mutter", ipa: "/ˈmʊtɐ/", relation: "inherited", shift: "High German t", note: "From Old High German muoter." },
        { id: "meh2ter-la-mater", lang: "LA", word: "māter", ipa: "/ˈmaː.ter/", relation: "inherited", shift: "keeps *m", note: "Long ā reflects PIE *-eh₂-." },
        { id: "meh2ter-fr-mere", lang: "FR", word: "mère", ipa: "/mɛʁ/", relation: "inherited", shift: "Latin mātrem", note: "Parallel Romance reduction alongside père and frère." },
        { id: "meh2ter-grc-meter", lang: "GRC", word: "μήτηρ (mḗtēr)", ipa: "/mɛ̌ː.tɛːr/", relation: "inherited", shift: "Attic *ā → ē", note: "Attic-Ionic shifted long *ā to ē; Doric kept mā́tēr." },
        { id: "meh2ter-sa-matr", lang: "SA", word: "मातृ (mātṛ́)", ipa: "/mɑː.tŕ̩/", relation: "inherited", shift: "keeps *mā", note: "Zero-grade suffix -tṛ́ mirrors pitṛ́." },
        { id: "meh2ter-fa-madar", lang: "FA", word: "مادر (mādar)", ipa: "/mɒːˈdær/", relation: "inherited", shift: "Old Persian mātar", note: "Direct Persian reflex with preserved long ā." }
      ]
    },
    {
      id: "bher",
      pie: "*bʰer-",
      ascii: "bher",
      gloss: "to bear, carry",
      domain: "Action",
      pgmc: "*beraną",
      essay:
        "The voiced aspirated stop *bʰ reveals how differently Indo-European branches resolved aspiration. Germanic and Indo-Iranian lost or kept voicing as plain /b/ (bear, bordan) or /bʱ/ (bhárati); Latin devoiced *bʰ to /f/ (ferō); and Ancient Greek devoiced it to aspirated /pʰ/ (phérō).",
      grimmTag: "bʰ → b",
      cognates: [
        { id: "bher-en-bear", lang: "EN", word: "bear", ipa: "/bɛər/", relation: "grimm", shift: "bʰ → b", note: "Inherited via Old English beran; Grimm's Law de-aspirated *bʰ to b." },
        { id: "bher-en-transfer", lang: "EN", word: "transfer", ipa: "/trænsˈfɜːr/", relation: "loan", shift: "via Latin ferō", note: "Latin compound trāns + ferō ('carry across'); also in fertile and infer." },
        { id: "bher-en-metaphor", lang: "EN", word: "metaphor", ipa: "/ˈmɛtəfɔːr/", relation: "loan", shift: "via Greek phérō", note: "From Greek metaphorá ('a carrying over')." },
        { id: "bher-de-gebaren", lang: "DE", word: "gebären", ipa: "/ɡəˈbɛːʁən/", relation: "grimm", shift: "bʰ → b", note: "Literally 'to bear/bring forth', cognate with English bear and birth." },
        { id: "bher-la-fero", lang: "LA", word: "ferō", ipa: "/ˈfe.roː/", relation: "inherited", shift: "Italic bʰ → f", note: "Initial *bʰ regularly became f- in Latin." },
        { id: "bher-fr-fertile", lang: "FR", word: "fertile", ipa: "/fɛʁ.til/", relation: "loan", shift: "Latin fertilis", note: "From Latin fertilis ('bearing abundantly'), derived from ferō." },
        { id: "bher-grc-phero", lang: "GRC", word: "φέρω (phérō)", ipa: "/pʰé.rɔː/", relation: "inherited", shift: "Greek bʰ → ph", note: "Greek devoiced voiced aspirates (*bʰ → pʰ)." },
        { id: "bher-sa-bharati", lang: "SA", word: "भरति (bhárati)", ipa: "/ˈbʱɐ.rɐ.ti/", relation: "inherited", shift: "keeps *bʰ", note: "Sanskrit uniquely preserves the original PIE voiced aspirate bʰ." },
        { id: "bher-fa-bordan", lang: "FA", word: "بردن (bordan)", ipa: "/borˈdæn/", relation: "inherited", shift: "Iranian bʰ → b", note: "Modern Persian verb 'to carry, take away'." }
      ]
    },
    {
      id: "ped",
      pie: "*ped-",
      ascii: "ped",
      gloss: "foot",
      domain: "Anatomy",
      pgmc: "*fōts",
      essay:
        "A textbook double demonstration of Grimm's Law inside a single syllable: PIE lengthened-grade *pōds underwent both *p → f and *d → t to become Proto-Germanic *fōts and English foot. Meanwhile Latin pēs (stem ped-) and Greek poús (stem pod-) retained both original consonants, returning to English in pedal and tripod.",
      grimmTag: "p → f, d → t",
      cognates: [
        { id: "ped-en-foot", lang: "EN", word: "foot", ipa: "/fʊt/", relation: "grimm", shift: "p → f, d → t", note: "Displays two Grimm's Law shifts simultaneously from *pōds." },
        { id: "ped-en-pedal", lang: "EN", word: "pedal", ipa: "/ˈpɛdəl/", relation: "loan", shift: "via Latin ped-", note: "Borrowed from Latin pedālis; contrasts directly with native foot." },
        { id: "ped-de-fuss", lang: "DE", word: "Fuß", ipa: "/fuːs/", relation: "grimm", shift: "p → f, t → s", note: "Grimm's p → f plus High German Consonant Shift t → ß." },
        { id: "ped-la-pes", lang: "LA", word: "pēs (pedis)", ipa: "/peːs/", relation: "inherited", shift: "keeps p, d", note: "Oblique stem ped- gave Romance pied and English pedestrian." },
        { id: "ped-fr-pied", lang: "FR", word: "pied", ipa: "/pje/", relation: "inherited", shift: "Latin pedem", note: "Stressed short e diphthongized to ie in Old French." },
        { id: "ped-grc-pous", lang: "GRC", word: "πούς (poús)", ipa: "/pǒːs/", relation: "inherited", shift: "o-grade *pod-", note: "Genitive podós appears in octopus and podiatrist." },
        { id: "ped-sa-pad", lang: "SA", word: "पद् (pád)", ipa: "/ˈpɐd/", relation: "inherited", shift: "keeps p, d", note: "Also related to pada ('step, verse foot')." },
        { id: "ped-fa-pa", lang: "FA", word: "پا (pā)", ipa: "/pɒː/", relation: "inherited", shift: "Old Persian pāda", note: "Final -d was lost in Middle/New Persian, leaving pā." }
      ]
    },
    {
      id: "h2ster",
      pie: "*h₂stḗr",
      ascii: "h2ster",
      gloss: "star",
      domain: "Cosmos",
      pgmc: "*sternō",
      essay:
        "The initial laryngeal *h₂ vanished in Germanic and Italic (star, stēlla), whereas Ancient Greek vocalized it as a prothetic a- (astḗr). Indo-Iranian preserved *st- in Vedic stṛ́- and Persian setāre, while French étoile lost its s before t in Old French (esteile → étoile).",
      grimmTag: "*h₂ vocalization",
      cognates: [
        { id: "h2ster-en-star", lang: "EN", word: "star", ipa: "/stɑːr/", relation: "inherited", shift: "PGmc *sternō", note: "From Old English steorra; *st cluster blocked Grimm's Law on t." },
        { id: "h2ster-en-astronomy", lang: "EN", word: "astronomy", ipa: "/əˈstrɒnəmi/", relation: "loan", shift: "via Greek", note: "From Greek ástron ('star') + nómos ('law')." },
        { id: "h2ster-de-stern", lang: "DE", word: "Stern", ipa: "/ʃtɛʁn/", relation: "inherited", shift: "keeps *stern-", note: "Preserves the -n- suffix seen in Proto-Germanic *sternō." },
        { id: "h2ster-la-stella", lang: "LA", word: "stēlla", ipa: "/ˈsteːl.la/", relation: "inherited", shift: "*stēr-lā", note: "Diminutive formation *stēr-lā assimilated to stēlla." },
        { id: "h2ster-fr-etoile", lang: "FR", word: "étoile", ipa: "/e.twal/", relation: "inherited", shift: "Latin stēlla", note: "Prothetic é- replaced lost s- before t in Old French." },
        { id: "h2ster-grc-aster", lang: "GRC", word: "ἀστήρ (astḗr)", ipa: "/as.tɛ̌ːr/", relation: "inherited", shift: "*h₂ → a-", note: "Famous proof of PIE laryngeals: initial *h₂ left a- in Greek." },
        { id: "h2ster-sa-tara", lang: "SA", word: "तारा (tārā)", ipa: "/tɑː.rɑː/", relation: "inherited", shift: "Vedic stṛ́-", note: "Simplified initial *st- in classical Sanskrit, though Vedic kept stṛ́-." },
        { id: "h2ster-fa-setare", lang: "FA", word: "ستاره (setāre)", ipa: "/se.tɒːˈɾe/", relation: "inherited", shift: "Old Persian *stār-", note: "Epenthetic e- splits the initial st- cluster in modern Persian." }
      ]
    },
    {
      id: "wodr",
      pie: "*wódr̥",
      ascii: "wodr",
      gloss: "water",
      domain: "Nature",
      pgmc: "*watōr",
      essay:
        "An archaic heteroclitic r/n-stem: nominative *wódr̥ alternated with oblique *udnés. Grimm's Law shifted *d → t in English water, and the High German Consonant Shift turned *t → ss in Wasser. Greek hýdōr comes from zero-grade *ud-, powering English hydrate and hydrogen.",
      grimmTag: "d → t",
      cognates: [
        { id: "wodr-en-water", lang: "EN", word: "water", ipa: "/ˈwɔːtər/", relation: "grimm", shift: "d → t", note: "Old English wæter; Grimm's Law devoiced PIE *d to t." },
        { id: "wodr-en-hydrate", lang: "EN", word: "hydrate", ipa: "/ˈhaɪdreɪt/", relation: "loan", shift: "via Greek hýdōr", note: "Zero-grade Greek reflex *ud- with rough breathing h-." },
        { id: "wodr-en-otter", lang: "EN", word: "otter", ipa: "/ˈɒtər/", relation: "grimm", shift: "d → t (*udrós)", note: "Literally 'the water animal' from zero-grade *udrós." },
        { id: "wodr-de-wasser", lang: "DE", word: "Wasser", ipa: "/ˈvasɐ/", relation: "grimm", shift: "d → t → ss", note: "Shows both Grimm's Law and High German t → ss." },
        { id: "wodr-la-unda", lang: "LA", word: "unda", ipa: "/ˈun.da/", relation: "inherited", shift: "nasalized *ud-n-", note: "Means 'wave'; source of English undulate and inundate." },
        { id: "wodr-fr-onde", lang: "FR", word: "onde", ipa: "/ɔ̃d/", relation: "inherited", shift: "Latin unda", note: "Used in French for 'wave, ripple, radio wave'." },
        { id: "wodr-grc-hydor", lang: "GRC", word: "ὕδωρ (hýdōr)", ipa: "/hý.dɔːr/", relation: "inherited", shift: "zero-grade *ud-", note: "Classic Greek r/n-stem parallel to English water." },
        { id: "wodr-sa-udan", lang: "SA", word: "उदन् (udán)", ipa: "/u.dɐ́n/", relation: "inherited", shift: "n-stem oblique", note: "Preserves the -n- stem alternation lost in English." }
      ]
    },
    {
      id: "kwel",
      pie: "*kʷel-",
      ascii: "kwel",
      gloss: "to turn, wheel",
      domain: "Technology",
      pgmc: "*hwehwlą",
      essay:
        "The labiovelar *kʷ ('k' with rounded lips) split along fascinating paths: in Germanic reduplicated *kʷekʷlós it became *hwehwlą and English wheel (Grimm *kʷ → hw); in Greek kýklos it delabialized before u; and in Indo-Iranian it palatalized into Sanskrit cakrá and Persian čarx.",
      grimmTag: "kʷ → hw",
      cognates: [
        { id: "kwel-en-wheel", lang: "EN", word: "wheel", ipa: "/wiːl/", relation: "grimm", shift: "kʷ → hw", note: "From Old English hwēol < reduplicated *kʷe-kʷl-ós." },
        { id: "kwel-en-cycle", lang: "EN", word: "cycle", ipa: "/ˈsaɪkəl/", relation: "loan", shift: "via Greek kýklos", note: "Exact reduplicated cognate of wheel, borrowed through Latin/Greek." },
        { id: "kwel-de-hals", lang: "DE", word: "Hals", ipa: "/hals/", relation: "grimm", shift: "kʷ → h", note: "Means 'neck' ('that which turns/swivels')." },
        { id: "kwel-la-colo", lang: "LA", word: "colō", ipa: "/ˈko.loː/", relation: "inherited", shift: "kʷ → c", note: "'To move around, tend, cultivate'; source of colony and culture." },
        { id: "kwel-fr-cycle", lang: "FR", word: "cycle", ipa: "/sikl/", relation: "loan", shift: "via Greek kýklos", note: "Learned borrowing alongside native cou ('neck') from Latin collum." },
        { id: "kwel-grc-kyklos", lang: "GRC", word: "κύκλος (kýklos)", ipa: "/ký.klos/", relation: "inherited", shift: "reduplicated", note: "Exact structural twin of English wheel and Sanskrit cakrá." },
        { id: "kwel-sa-cakra", lang: "SA", word: "चक्र (cakrá)", ipa: "/tɕɐ.krɐ́/", relation: "inherited", shift: "kʷ → c", note: "First *kʷ palatalized before *e into c /tɕ/." },
        { id: "kwel-fa-carx", lang: "FA", word: "چرخ (čarx)", ipa: "/tʃærx/", relation: "inherited", shift: "Iranian *čaxra", note: "Persian 'wheel, spinning wheel, celestial sphere'." }
      ]
    },
    {
      id: "weyd",
      pie: "*weyd-",
      ascii: "weyd",
      gloss: "to see, know",
      domain: "Cognition",
      pgmc: "*witaną",
      essay:
        "In Proto-Indo-European, seeing and knowing were two aspects of one verb: the stative perfect *wóyde literally meant 'I have seen, therefore I know' (Greek oîda, Sanskrit véda, English wit). Grimm's Law shifted *d → t in wit, while Latin videō kept d and entered English as video and vision.",
      grimmTag: "d → t",
      cognates: [
        { id: "weyd-en-wit", lang: "EN", word: "wit", ipa: "/wɪt/", relation: "grimm", shift: "d → t", note: "Old English witan ('to know'); also in wise and witness." },
        { id: "weyd-en-video", lang: "EN", word: "video", ipa: "/ˈvɪdioʊ/", relation: "loan", shift: "via Latin videō", note: "Latin first-person singular 'I see', adopted in 20th-century English." },
        { id: "weyd-de-wissen", lang: "DE", word: "wissen", ipa: "/ˈvɪsən/", relation: "grimm", shift: "d → t → ss", note: "Standard German verb 'to know (a fact)'." },
        { id: "weyd-la-video", lang: "LA", word: "videō", ipa: "/ˈwi.de.oː/", relation: "inherited", shift: "keeps d", note: "Preserved original *d; source of vision, evident, and advise." },
        { id: "weyd-fr-voir", lang: "FR", word: "voir", ipa: "/vwaʁ/", relation: "inherited", shift: "Latin vidēre", note: "Intervocalic -d- dropped out in Old French veoir → voir." },
        { id: "weyd-grc-oida", lang: "GRC", word: "οἶδα (oîda)", ipa: "/ôi.da/", relation: "inherited", shift: "lost initial *w", note: "Greek lost initial digamma *w- (*woida → oîda); related to idéa." },
        { id: "weyd-sa-veda", lang: "SA", word: "वेद (véda)", ipa: "/ˈʋeː.dɐ/", relation: "inherited", shift: "keeps v, d", note: "Sacred 'knowledge', exact cognate of Greek oîda and English wit." }
      ]
    },
    {
      id: "ghostis",
      pie: "*gʰóstis",
      ascii: "ghostis",
      gloss: "stranger, guest, host",
      domain: "Society",
      pgmc: "*gastiz",
      essay:
        "Reciprocal hospitality united guest and host under one root. In Germanic, *gʰ became plain /g/ (guest, Gast). In Latin, *gʰ became /h/ (hostis 'stranger, enemy' and hospes 'host'), which entered English via Old French as host and hospital—turning one PIE word into apparent opposites.",
      grimmTag: "gʰ → g",
      cognates: [
        { id: "ghostis-en-guest", lang: "EN", word: "guest", ipa: "/ɡɛst/", relation: "grimm", shift: "gʰ → g", note: "Via Old Norse gestr / Old English giest; Grimm's Law de-aspirated *gʰ." },
        { id: "ghostis-en-host", lang: "EN", word: "host", ipa: "/hoʊst/", relation: "loan", shift: "via Old French", note: "From Latin hospes (*hosti-potis 'guest-lord'); doublet of guest." },
        { id: "ghostis-en-hospital", lang: "EN", word: "hospital", ipa: "/ˈhɒspɪtəl/", relation: "loan", shift: "via Latin hospes", note: "Derived from Latin hospitālis ('of a guest')." },
        { id: "ghostis-de-gast", lang: "DE", word: "Gast", ipa: "/ɡast/", relation: "grimm", shift: "gʰ → g", note: "Preserves the Proto-Germanic vowel a." },
        { id: "ghostis-la-hostis", lang: "LA", word: "hostis", ipa: "/ˈhos.tis/", relation: "inherited", shift: "Italic gʰ → h", note: "Originally 'stranger', later 'enemy' (source of hostile)." },
        { id: "ghostis-fr-hote", lang: "FR", word: "hôte", ipa: "/ot/", relation: "inherited", shift: "Latin hospitem", note: "Means both 'host' and 'guest' in French, preserving the ancient reciprocity." }
      ]
    },
    {
      id: "neh2us",
      pie: "*néh₂us",
      ascii: "neh2us",
      gloss: "boat, ship",
      domain: "Maritime",
      pgmc: "*nōr-",
      essay:
        "An ancient maritime word shared across Atlantic, Mediterranean, and Indian Ocean speech communities. Latin nāvis gave English navy and navigate; Greek naûs gave nausea ('seasickness'); Sanskrit naú and Persian nāv preserve the root intact across four millennia.",
      grimmTag: "Maritime root",
      cognates: [
        { id: "neh2us-en-navy", lang: "EN", word: "navy", ipa: "/ˈneɪvi/", relation: "loan", shift: "via Old French", note: "From Old French navie < Latin nāvis ('ship')." },
        { id: "neh2us-en-nausea", lang: "EN", word: "nausea", ipa: "/ˈnɔːziə/", relation: "loan", shift: "via Greek naûs", note: "Literally 'ship-sickness' from Greek nausía." },
        { id: "neh2us-la-navis", lang: "LA", word: "nāvis", ipa: "/ˈnaː.wis/", relation: "inherited", shift: "long ā (*eh₂)", note: "Source of naval, navigate, and nave (of a church)." },
        { id: "neh2us-fr-navire", lang: "FR", word: "navire", ipa: "/na.viʁ/", relation: "inherited", shift: "Latin nāvis", note: "Standard French word for 'ship, vessel'." },
        { id: "neh2us-grc-naus", lang: "GRC", word: "ναῦς (naûs)", ipa: "/nâu̯s/", relation: "inherited", shift: "keeps *nāu-", note: "Also gave nautical and astronaut ('star-sailor')." },
        { id: "neh2us-sa-nau", lang: "SA", word: "नौ (naú)", ipa: "/nɐ́u/", relation: "inherited", shift: "keeps *nāu-", note: "Vedic and Classical Sanskrit word for 'boat, ship'." },
        { id: "neh2us-fa-nav", lang: "FA", word: "ناو (nāv)", ipa: "/nɒːv/", relation: "inherited", shift: "Old Persian nāvi-", note: "Modern Persian 'warship, naval vessel, water channel'." }
      ]
    },
    {
      id: "dhwer",
      pie: "*dʰwer-",
      ascii: "dhwer",
      gloss: "door, gate",
      domain: "Dwelling",
      pgmc: "*durz",
      essay:
        "Voiced aspirate *dʰ diverged cleanly by family: Germanic English kept /d/ (door), High German later devoiced it to /t/ (Tür), Latin shifted *dʰ to /f/ (foris, forum 'public space outdoors'), Greek devoiced it to /tʰ/ (thýra), and Indo-Iranian kept /d/ (dvā́ra, dar).",
      grimmTag: "dʰ → d",
      cognates: [
        { id: "dhwer-en-door", lang: "EN", word: "door", ipa: "/dɔːr/", relation: "grimm", shift: "dʰ → d", note: "Old English duru/dor; Grimm's Law simplified *dʰ to d." },
        { id: "dhwer-en-forum", lang: "EN", word: "forum", ipa: "/ˈfɔːrəm/", relation: "loan", shift: "via Latin foris", note: "Literally 'that which is outside the door', cognate with foreign." },
        { id: "dhwer-de-tur", lang: "DE", word: "Tür", ipa: "/tyːɐ̯/", relation: "grimm", shift: "dʰ → d → t", note: "High German shifted Germanic d to t, parallel to English door." },
        { id: "dhwer-la-foris", lang: "LA", word: "foris", ipa: "/ˈfo.ris/", relation: "inherited", shift: "Italic dʰ → f", note: "'Door, gate'; adverb forīs meant 'out of doors'." },
        { id: "dhwer-fr-hors", lang: "FR", word: "hors", ipa: "/ɔʁ/", relation: "inherited", shift: "Latin forīs", note: "Old French fors → hors ('outside, beyond')." },
        { id: "dhwer-grc-thyra", lang: "GRC", word: "θύρα (thýra)", ipa: "/tʰý.raː/", relation: "inherited", shift: "Greek dʰ → th", note: "Source of thyroid ('shield-shaped like a door')." },
        { id: "dhwer-sa-dvara", lang: "SA", word: "द्वार (dvā́ra)", ipa: "/dʋɑː.rɐ/", relation: "inherited", shift: "keeps d", note: "Reflected in South Asian place names like Haridwar." },
        { id: "dhwer-fa-dar", lang: "FA", word: "در (dar)", ipa: "/dær/", relation: "inherited", shift: "Old Persian *dvara", note: "Standard Persian 'door, gate'; also in darbār ('royal court')." }
      ]
    },
    {
      id: "h3reg",
      pie: "*h₃reǵ-",
      ascii: "h3reg",
      gloss: "to straighten, rule",
      domain: "Order",
      pgmc: "*rehtaz",
      essay:
        "From 'stretching in a straight line' arose geometry, morality, and kingship. English inherited right from *h₃reǵtós, while borrowing royal, rule, and direct from the Italic/Romance reflex rēx ('king') and rēgula ('straightedge'). Sanskrit rā́jan and Persian rāst preserve the eastern branch.",
      grimmTag: "Order & Kingship",
      cognates: [
        { id: "h3reg-en-right", lang: "EN", word: "right", ipa: "/raɪt/", relation: "inherited", shift: "PGmc *rehtaz", note: "From *h₃reǵtós ('straight, just'); *kt cluster stayed ht in Germanic." },
        { id: "h3reg-en-royal", lang: "EN", word: "royal", ipa: "/ˈrɔɪəl/", relation: "loan", shift: "via Old French", note: "From Latin rēgālis ('kingly'), built on rēx." },
        { id: "h3reg-de-recht", lang: "DE", word: "Recht", ipa: "/ʁɛçt/", relation: "inherited", shift: "PGmc *rehtaz", note: "Means both 'right' and 'law' in German." },
        { id: "h3reg-la-rex", lang: "LA", word: "rēx (rēgis)", ipa: "/reːks/", relation: "inherited", shift: "root noun *rēg-s", note: "Literally 'one who sets straight'; cognate with Sanskrit rā́jan." },
        { id: "h3reg-fr-roi", lang: "FR", word: "roi", ipa: "/ʁwa/", relation: "inherited", shift: "Latin rēgem", note: "Evolved from Latin accusative rēgem." },
        { id: "h3reg-grc-orego", lang: "GRC", word: "ὀρέγω (orégō)", ipa: "/o.ré.ɡɔː/", relation: "inherited", shift: "*h₃ → o-", note: "'To stretch out, reach'; initial o- preserves the *h₃ laryngeal." },
        { id: "h3reg-sa-rajan", lang: "SA", word: "राजन् (rā́jan)", ipa: "/ˈrɑː.dʑɐn/", relation: "inherited", shift: "Satem *ǵ → j", note: "Sanskrit 'king, ruler' (source of maharaja and raj)." },
        { id: "h3reg-fa-rast", lang: "FA", word: "راست (rāst)", ipa: "/rɒːst/", relation: "inherited", shift: "Old Persian rāsta", note: "Persian 'straight, true, right-hand'." }
      ]
    },
    {
      id: "treyes",
      pie: "*tréyes",
      ascii: "treyes",
      gloss: "three",
      domain: "Number",
      pgmc: "*þrīz",
      essay:
        "The canonical Grimm's Law benchmark for T → TH (*t → θ). While Latin trēs, Greek treîs, French trois, and Sanskrit trí all preserve the initial dental stop /t/, Proto-Germanic spirantized *t to voiceless dental fricative *þ /θ/, giving English three.",
      grimmTag: "t → θ",
      cognates: [
        { id: "treyes-en-three", lang: "EN", word: "three", ipa: "/θriː/", relation: "grimm", shift: "t → θ", note: "Canonical Grimm's Law shift of voiceless *t to th /θ/." },
        { id: "treyes-en-trio", lang: "EN", word: "trio", ipa: "/ˈtriːoʊ/", relation: "loan", shift: "via Italian/Latin", note: "Latinate borrowing keeping original t-, alongside triple and triangle." },
        { id: "treyes-de-drei", lang: "DE", word: "drei", ipa: "/dʁaɪ/", relation: "grimm", shift: "t → θ → d", note: "Underwent Grimm's t → θ, then continental West Germanic θ → d." },
        { id: "treyes-la-tres", lang: "LA", word: "trēs", ipa: "/treːs/", relation: "inherited", shift: "keeps *t", note: "Preserves original PIE voiceless *t." },
        { id: "treyes-fr-trois", lang: "FR", word: "trois", ipa: "/tʁwa/", relation: "inherited", shift: "Latin trēs", note: "Retains initial t- from Latin." },
        { id: "treyes-grc-treis", lang: "GRC", word: "τρεῖς (treîs)", ipa: "/trêːs/", relation: "inherited", shift: "keeps *t", note: "Direct Hellenic cognate." },
        { id: "treyes-sa-tri", lang: "SA", word: "त्रि (trí)", ipa: "/trí/", relation: "inherited", shift: "keeps *t", note: "Stem tri- seen in Trimurti and trigonometry-parallel Sanskrit." },
        { id: "treyes-fa-se", lang: "FA", word: "سه (se)", ipa: "/se/", relation: "inherited", shift: "Old Persian *θrayah", note: "Initial *tr- became *θr- in Proto-Iranian and simplified to s- in Persian." }
      ]
    },
    {
      id: "krnom",
      pie: "*ḱr̥nom",
      ascii: "krnom",
      gloss: "horn",
      domain: "Anatomy",
      pgmc: "*hurną",
      essay:
        "Illustrates both Grimm's Law K → H (*ḱ → h) and the great Centum–Satem split. In western Centum languages, *ḱ merged with plain *k: Latin cornū and Greek kéras kept /k/, while Germanic shifted *k → h in horn. In eastern Satem languages, *ḱ assibilated to ś/s in Sanskrit śṛ́ṅga and Persian sorū.",
      grimmTag: "k → h",
      cognates: [
        { id: "krnom-en-horn", lang: "EN", word: "horn", ipa: "/hɔːrn/", relation: "grimm", shift: "k → h", note: "Canonical Grimm's Law shift of velar *k to glottal fricative h." },
        { id: "krnom-en-unicorn", lang: "EN", word: "unicorn", ipa: "/ˈjuːnɪkɔːrn/", relation: "loan", shift: "via Latin cornū", note: "Literally 'one-horn', preserving unshifted Latin c /k/." },
        { id: "krnom-de-horn", lang: "DE", word: "Horn", ipa: "/hɔʁn/", relation: "grimm", shift: "k → h", note: "Identical Germanic reflex to English horn." },
        { id: "krnom-la-cornu", lang: "LA", word: "cornū", ipa: "/ˈkor.nuː/", relation: "inherited", shift: "Centum *ḱ → k", note: "Also gave English corner, cornet, and cornucopia." },
        { id: "krnom-fr-corne", lang: "FR", word: "corne", ipa: "/kɔʁn/", relation: "inherited", shift: "Latin cornua", note: "From neuter plural cornua treated as feminine singular." },
        { id: "krnom-grc-keras", lang: "GRC", word: "κέρας (kéras)", ipa: "/ké.ras/", relation: "inherited", shift: "Centum *ḱ → k", note: "Source of keratin and rhinoceros ('nose-horn')." },
        { id: "krnom-sa-srnga", lang: "SA", word: "शृङ्ग (śṛ́ṅga)", ipa: "/ɕŕ̩ŋ.ɡɐ/", relation: "inherited", shift: "Satem *ḱ → ś", note: "Satem palatalization turned *ḱ into palatal sibilant ś." },
        { id: "krnom-fa-soru", lang: "FA", word: "سرو (sorū)", ipa: "/soˈɾuː/", relation: "inherited", shift: "Satem *ḱ → s", note: "Classical Persian 'horn' (Avestan srū-)." }
      ]
    },
    {
      id: "dekm",
      pie: "*déḱm̥",
      ascii: "dekm",
      gloss: "ten",
      domain: "Number",
      pgmc: "*tehun",
      essay:
        "Canonical Grimm's Law D → T (*d → t). PIE *déḱm̥ underwent two shifts in Germanic (*d → t and *ḱ → h) to become Proto-Germanic *tehun and English ten. German zehn went one step further via the High German shift (*t → ts). Latin decem kept d and returned in decimal.",
      grimmTag: "d → t",
      cognates: [
        { id: "dekm-en-ten", lang: "EN", word: "ten", ipa: "/tɛn/", relation: "grimm", shift: "d → t", note: "Canonical Grimm's Law devoicing of *d to t (with loss of medial *h)." },
        { id: "dekm-en-decimal", lang: "EN", word: "decimal", ipa: "/ˈdɛsɪməl/", relation: "loan", shift: "via Latin decem", note: "Learned Latinate numeral root alongside decade (via Greek)." },
        { id: "dekm-de-zehn", lang: "DE", word: "zehn", ipa: "/tseːn/", relation: "grimm", shift: "d → t → ts", note: "Grimm's d → t followed by High German affrication t → z /ts/." },
        { id: "dekm-la-decem", lang: "LA", word: "decem", ipa: "/ˈde.kem/", relation: "inherited", shift: "keeps *d, *k", note: "Source of December (originally the 10th Roman month)." },
        { id: "dekm-fr-dix", lang: "FR", word: "dix", ipa: "/dis/", relation: "inherited", shift: "Latin decem", note: "Palatalized *k before e yielded s in French dix." },
        { id: "dekm-grc-deka", lang: "GRC", word: "δέκα (déka)", ipa: "/dé.ka/", relation: "inherited", shift: "syllabic *m̥ → a", note: "Final syllabic nasal *m̥ vocalized to -a in Greek." },
        { id: "dekm-sa-dasa", lang: "SA", word: "दश (dáśa)", ipa: "/ˈdɐ.ɕɐ/", relation: "inherited", shift: "Satem *ḱ → ś", note: "Preserves d- while palatalizing *ḱ to ś." },
        { id: "dekm-fa-dah", lang: "FA", word: "ده (dah)", ipa: "/dæh/", relation: "inherited", shift: "Satem *ḱ → h", note: "Old Iranian *dasa shifted s → h in Modern Persian." }
      ]
    },
    {
      id: "genh1",
      pie: "*ǵénh₁-",
      ascii: "genh1",
      gloss: "to beget, kin",
      domain: "Kinship",
      pgmc: "*kunją",
      essay:
        "Canonical Grimm's Law G → K (*ǵ → k). The voiced palatovelar stop *ǵ devoiced to /k/ in Germanic (kin, kind, German Kind), stayed /g/ in Latin genus and Greek génos, and assibilated in Indo-Iranian (Sanskrit jána, Persian zādan). Latin genus entered English directly and via French genre.",
      grimmTag: "g → k",
      cognates: [
        { id: "genh1-en-kin", lang: "EN", word: "kin", ipa: "/kɪn/", relation: "grimm", shift: "g → k", note: "Canonical Grimm's Law devoicing of *ǵ to k; also in kind and king." },
        { id: "genh1-en-genus", lang: "EN", word: "genus", ipa: "/ˈdʒiːnəs/", relation: "loan", shift: "via Latin genus", note: "Borrowed unshifted Latin cognate; also in generate and gene." },
        { id: "genh1-de-kind", lang: "DE", word: "Kind", ipa: "/kɪnt/", relation: "grimm", shift: "g → k", note: "From *ǵénh₁tis ('offspring, child')." },
        { id: "genh1-la-genus", lang: "LA", word: "genus", ipa: "/ˈɡe.nus/", relation: "inherited", shift: "keeps *g", note: "Cognate with gēns ('clan') and gignō ('beget')." },
        { id: "genh1-fr-genre", lang: "FR", word: "genre", ipa: "/ʒɑ̃ʁ/", relation: "inherited", shift: "Latin genere", note: "Entered English as a cultural borrowing for 'kind, style'." },
        { id: "genh1-grc-genos", lang: "GRC", word: "γένος (génos)", ipa: "/ɡé.nos/", relation: "inherited", shift: "keeps *g", note: "Source of genetics, genealogy, and oxygen." },
        { id: "genh1-sa-jana", lang: "SA", word: "जन (jána)", ipa: "/ˈdʑɐ.nɐ/", relation: "inherited", shift: "Satem *ǵ → j", note: "Means 'person, race, tribe' (as in janapada)." },
        { id: "genh1-fa-zadan", lang: "FA", word: "زادن (zādan)", ipa: "/zɒːˈdæn/", relation: "inherited", shift: "Satem *ǵ → z", note: "Persian verb 'to give birth, be born'." }
      ]
    }
  ];

  const ATLAS_LINKS = [
    ["ph2ter", "meh2ter"],
    ["ph2ter", "genh1"],
    ["meh2ter", "genh1"],
    ["ped", "krnom"],
    ["treyes", "dekm"],
    ["h2ster", "kwel"],
    ["wodr", "neh2us"],
    ["ghostis", "h3reg"],
    ["dhwer", "ghostis"],
    ["weyd", "h3reg"],
    ["bher", "ped"],
    ["bher", "kwel"]
  ];

  const GRIMM_STEPS = [
    {
      code: "P → F",
      title: "Voiceless bilabial stop /p/ → labiodental fricative /f/",
      formula: "PIE *ph₂tḗr → LA pater vs. EN father",
      rootId: "ph2ter",
      highlightIds: ["ph2ter-en-father", "ph2ter-de-vater", "ph2ter-la-pater", "ph2ter-grc-pater"],
      detail: "Unaspirated voiceless stops spirantized in Proto-Germanic. The lips relaxed from a full stop (/p/) to a continuous breathy friction (/f/), while Latin and Greek kept /p/."
    },
    {
      code: "T → TH",
      title: "Voiceless alveolar stop /t/ → dental fricative /θ/",
      formula: "PIE *tréyes → LA trēs vs. EN three",
      rootId: "treyes",
      highlightIds: ["treyes-en-three", "treyes-la-tres", "treyes-grc-treis", "treyes-sa-tri"],
      detail: "Initial *t became voiceless th /θ/ in Germanic (*þrīz → three). Only when preceded by *s (as in *h₂stḗr → star) was *t shielded from the shift."
    },
    {
      code: "K → H",
      title: "Voiceless velar stop /k/ → glottal fricative /h/",
      formula: "PIE *ḱr̥nom → LA cornū vs. EN horn",
      rootId: "krnom",
      highlightIds: ["krnom-en-horn", "krnom-de-horn", "krnom-la-cornu", "krnom-grc-keras"],
      detail: "PIE *k first opened to velar fricative *x (like German Bach), then weakened word-initially to /h/ in English horn and German Horn."
    },
    {
      code: "D → T",
      title: "Voiced alveolar stop /d/ → voiceless stop /t/",
      formula: "PIE *déḱm̥ → LA decem vs. EN ten",
      rootId: "dekm",
      highlightIds: ["dekm-en-ten", "dekm-de-zehn", "dekm-la-decem", "dekm-grc-deka"],
      detail: "To preserve contrast once old *t had become /θ/, Proto-Germanic devoiced all plain voiced stops (*b, *d, *g → p, t, k). Thus *déḱm̥ became ten and *ped- became foot."
    },
    {
      code: "G → K",
      title: "Voiced velar stop /g/ → voiceless stop /k/",
      formula: "PIE *ǵénh₁- → LA genus vs. EN kin",
      rootId: "genh1",
      highlightIds: ["genh1-en-kin", "genh1-de-kind", "genh1-la-genus", "genh1-grc-genos"],
      detail: "Just as *d → t, PIE voiced *g/*ǵ devoiced to /k/ in Germanic, giving English kin and German Kind alongside Latin genus and Greek génos."
    }
  ];

  // Application State
  const state = {
    mode: "tree", // "tree" | "atlas"
    activeRootId: "ph2ter",
    selectedNodeId: null, // cognate id or root id
    grimmOpen: false,
    grimmStep: 0,
    audioEnabled: false,
    sourceMode: "offline", // "offline" | "live" | "loading"
    sourceNote: "",
    liveTree: null, // custom tree built from live Wiktionary search when not matching a curated root
    liveEnrichment: {}, // cache by word lowercase -> { def, etymology, pieRoot, url }
    discovered: new Set(["ph2ter"]),
    bookmarks: [], // array of { id, word, lang, rootId, pie, gloss }
    view: { x: 0, y: 0, scale: 1 },
    nodes: [],
    edges: [],
    dragNode: null,
    panDrag: null,
    rafId: null
  };

  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // DOM References
  const dom = {
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    rootChips: document.getElementById("root-chips"),
    modeTree: document.getElementById("mode-tree"),
    modeAtlas: document.getElementById("mode-atlas"),
    grimmToggle: document.getElementById("grimm-toggle"),
    grimmBar: document.getElementById("grimm-bar"),
    grimmSteps: document.getElementById("grimm-steps"),
    grimmDetail: document.getElementById("grimm-detail"),
    grimmPrev: document.getElementById("grimm-prev"),
    grimmNext: document.getElementById("grimm-next"),
    grimmClose: document.getElementById("grimm-close"),
    audioToggle: document.getElementById("audio-toggle"),
    audioLabel: document.getElementById("audio-label"),
    logToggle: document.getElementById("log-toggle"),
    discoveryDrawer: document.getElementById("discovery-drawer"),
    discoveryCount: document.getElementById("discovery-count"),
    discoveredTotal: document.getElementById("discovered-total"),
    discoveredList: document.getElementById("discovered-list"),
    bookmarkTotal: document.getElementById("bookmark-total"),
    bookmarkList: document.getElementById("bookmark-list"),
    clearLogBtn: document.getElementById("clear-log-btn"),
    sourceBadge: document.getElementById("source-badge"),
    stageHint: document.getElementById("stage-hint"),
    svgWrap: document.getElementById("svg-wrap"),
    svg: document.getElementById("cognate-svg"),
    viewportGroup: document.getElementById("viewport-group"),
    layerRings: document.getElementById("layer-rings"),
    layerEdges: document.getElementById("layer-edges"),
    layerNodes: document.getElementById("layer-nodes"),
    zoomIn: document.getElementById("zoom-in"),
    zoomOut: document.getElementById("zoom-out"),
    zoomReset: document.getElementById("zoom-reset"),
    folioCard: document.getElementById("folio-card")
  };

  // Web Audio Gentle Chime Engine (created ONLY on user gesture)
  let audioCtx = null;

  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioContextCtor) {
        audioCtx = new AudioContextCtor();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playChime(freq = 587.33) {
    if (!state.audioEnabled) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = "sine";
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.36);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.44);
    osc2.stop(now + 0.44);
  }

  // Persistence Helpers (namespaced strictly)
  function loadPersistence() {
    try {
      const rawDisc = localStorage.getItem(STORAGE_KEYS.discovered);
      if (rawDisc) {
        const parsed = JSON.parse(rawDisc);
        if (Array.isArray(parsed) && parsed.length) {
          state.discovered = new Set(parsed.filter((id) => PIE_ROOTS.some((r) => r.id === id)));
        }
      }
      const rawBookmarks = localStorage.getItem(STORAGE_KEYS.bookmarks);
      if (rawBookmarks) {
        const parsed = JSON.parse(rawBookmarks);
        if (Array.isArray(parsed)) {
          state.bookmarks = parsed;
        }
      }
      const rawAudio = localStorage.getItem(STORAGE_KEYS.audio);
      if (rawAudio === "true") {
        // Keep audioEnabled state visual, AudioContext stays lazy until next user gesture
        state.audioEnabled = true;
      }
    } catch (_) {
      // Ignore storage errors in private browsing
    }
  }

  function savePersistence() {
    try {
      localStorage.setItem(STORAGE_KEYS.discovered, JSON.stringify([...state.discovered]));
      localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(state.bookmarks));
      localStorage.setItem(STORAGE_KEYS.audio, state.audioEnabled ? "true" : "false");
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function markDiscovered(rootId) {
    if (!PIE_ROOTS.some((r) => r.id === rootId)) return;
    if (!state.discovered.has(rootId)) {
      state.discovered.add(rootId);
      savePersistence();
    }
    renderDiscoveryDrawer();
  }

  // Normalization & Search Utilities
  function normalizeQuery(str) {
    return (str || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[ʰ₂₃₁̥ḗōāīū]/g, (ch) => {
        const map = { "ʰ": "h", "₂": "2", "₃": "3", "₁": "1", "̥": "", "ḗ": "e", "ō": "o", "ā": "a", "ī": "i", "ū": "u" };
        return map[ch] || "";
      })
      .replace(/[^a-z0-9*-]/g, "");
  }

  function cleanDisplayWord(word) {
    return word.replace(/\s*\([^)]*\)/g, "").trim();
  }

  function getActiveRoot() {
    if (state.liveTree && state.activeRootId === state.liveTree.id) {
      return state.liveTree;
    }
    return PIE_ROOTS.find((r) => r.id === state.activeRootId) || PIE_ROOTS[0];
  }

  function findOfflineMatch(query) {
    const qRaw = query.trim().toLowerCase();
    const qNorm = normalizeQuery(query);
    if (!qNorm) return null;

    // 1. Exact root id, ascii, or PIE symbol
    for (const root of PIE_ROOTS) {
      if (
        root.id === qNorm ||
        root.ascii === qNorm ||
        normalizeQuery(root.pie) === qNorm ||
        root.gloss.toLowerCase() === qRaw
      ) {
        return { root, cognate: null };
      }
    }

    // 2. Exact cognate word match
    for (const root of PIE_ROOTS) {
      for (const cog of root.cognates) {
        const bare = cleanDisplayWord(cog.word).toLowerCase();
        const parenMatch = cog.word.match(/\(([^)]+)\)/);
        const translit = parenMatch ? parenMatch[1].toLowerCase() : "";
        if (
          bare === qRaw ||
          normalizeQuery(bare) === qNorm ||
          (translit && normalizeQuery(translit) === qNorm)
        ) {
          return { root, cognate: cog };
        }
      }
    }

    // 3. Partial match on gloss or word
    for (const root of PIE_ROOTS) {
      if (root.gloss.toLowerCase().includes(qRaw) || normalizeQuery(root.pie).includes(qNorm)) {
        return { root, cognate: null };
      }
      for (const cog of root.cognates) {
        if (normalizeQuery(cog.word).includes(qNorm)) {
          return { root, cognate: cog };
        }
      }
    }

    return null;
  }

  // Keyless CORS Wiktionary Client + Safe DOMParser Extraction
  async function fetchWiktionary(word) {
    const clean = word.trim().replace(/^\*/, "");
    if (!clean) throw new Error("Empty query");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);

    const tryPage = async (candidate) => {
      const parseUrl = `https://en.wiktionary.org/w/api.php?action=parse&page=${encodeURIComponent(candidate)}&prop=text&format=json&origin=*`;
      const defUrl = `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(candidate)}`;

      const [parseRes, defRes] = await Promise.allSettled([
        fetch(parseUrl, { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch(defUrl, { signal: controller.signal }).then((r) => (r.ok ? r.json() : null))
      ]);

      const parseJson = parseRes.status === "fulfilled" ? parseRes.value : null;
      const defJson = defRes.status === "fulfilled" ? defRes.value : null;

      if (!parseJson || parseJson.error || !parseJson.parse || !parseJson.parse.text) {
        return null;
      }
      return { parseJson, defJson, title: parseJson.parse.title || candidate };
    };

    try {
      let result = await tryPage(clean);
      if (!result && clean !== clean.toLowerCase()) {
        result = await tryPage(clean.toLowerCase());
      }
      if (!result) {
        throw new Error("Entry not found on Wiktionary");
      }
      return extractWiktionaryData(result.title, result.parseJson.parse.text["*"], result.defJson);
    } finally {
      clearTimeout(timer);
    }
  }

  function extractWiktionaryData(title, rawHtml, defJson) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, "text/html");
    const rootEl = doc.querySelector(".mw-parser-output") || doc.body;

    // Extract clean English definitions from REST API if present
    let definition = "";
    let pos = "";
    if (defJson && Array.isArray(defJson.en) && defJson.en.length > 0) {
      const firstEntry = defJson.en[0];
      pos = firstEntry.partOfSpeech || "";
      if (Array.isArray(firstEntry.definitions) && firstEntry.definitions.length > 0) {
        const tmp = parser.parseFromString(firstEntry.definitions[0].definition || "", "text/html");
        definition = (tmp.body.textContent || "").replace(/\s+/g, " ").trim();
      }
    }

    // Isolate the English section in parsed HTML to read Etymology
    const children = Array.from(rootEl.children);
    let inEnglish = false;
    let inEtymology = false;
    const etymTexts = [];
    const pieMentions = [];
    const extractedCognates = [];

    const hasEnglishHeading = children.some((el) => el.querySelector("#English") || el.id === "English");
    if (!hasEnglishHeading) inEnglish = true;

    for (const el of children) {
      const text = (el.textContent || "").trim();
      const isH2 = el.tagName === "H2" || el.classList.contains("mw-heading2");
      if (isH2) {
        if (el.querySelector("#English") || el.id === "English" || /^English$/i.test(text)) {
          inEnglish = true;
          inEtymology = false;
          continue;
        } else if (inEnglish) {
          break; // Left English section
        }
      }
      if (!inEnglish) continue;

      const isH3 = el.tagName === "H3" || el.classList.contains("mw-heading3");
      if (isH3) {
        if (/Etymology/i.test(text)) {
          inEtymology = true;
          continue;
        } else if (inEtymology) {
          inEtymology = false;
        }
      }

      if (inEtymology && el.tagName === "P") {
        const cleanP = text.replace(/\[\d+\]/g, "").replace(/\s+/g, " ").trim();
        if (cleanP) etymTexts.push(cleanP);

        // Extract PIE mentions tagged with lang="ine-pro" or *root syntax
        el.querySelectorAll('[lang="ine-pro"], i').forEach((node) => {
          const t = (node.textContent || "").trim();
          if (t.startsWith("*") && t.length > 2 && t.length < 28) {
            pieMentions.push(t);
          }
        });

        // Extract linked language cognates from etymology paragraph
        const langMap = [
          { code: "LA", selector: '[lang="la"]' },
          { code: "GRC", selector: '[lang="grc"]' },
          { code: "DE", selector: '[lang="de"]' },
          { code: "FR", selector: '[lang="fr"]' },
          { code: "SA", selector: '[lang="sa"]' },
          { code: "FA", selector: '[lang="fa"]' },
          { code: "OE", selector: '[lang="ang"]' }
        ];
        for (const lm of langMap) {
          el.querySelectorAll(lm.selector).forEach((node) => {
            const w = (node.textContent || "").trim();
            if (w && w.length < 36 && !extractedCognates.some((c) => c.lang === lm.code && c.word === w)) {
              extractedCognates.push({ lang: lm.code, word: w });
            }
          });
        }
      }
    }

    const etymology = etymTexts.join(" ") || "Etymology section not explicitly listed on Wiktionary.";
    let pieRoot = pieMentions.find((m) => /[h₂₃₁ʷʰḗōāīūa-z]/i.test(m)) || "";
    if (!pieRoot) {
      const regexMatch = etymology.match(/Proto-Indo-European\s+(\*[^\s,.;)]+)/i);
      if (regexMatch) pieRoot = regexMatch[1];
    }

    return {
      title,
      pos,
      definition,
      etymology,
      pieRoot,
      extractedCognates: extractedCognates.slice(0, 8),
      url: `https://en.wiktionary.org/wiki/${encodeURIComponent(title)}`
    };
  }

  function matchCuratedRootByPie(pieStr) {
    if (!pieStr) return null;
    const norm = normalizeQuery(pieStr).replace(/-/g, "");
    if (!norm) return null;
    return PIE_ROOTS.find((r) => {
      const rNorm = normalizeQuery(r.pie).replace(/-/g, "");
      const aNorm = r.ascii.toLowerCase();
      return rNorm === norm || aNorm === norm || rNorm.startsWith(norm) || norm.startsWith(rNorm);
    }) || null;
  }

  function buildLiveTreeFromWiktionary(wikiData) {
    const rootLabel = wikiData.pieRoot || wikiData.title;
    const cognates = [
      {
        id: `live-en-${normalizeQuery(wikiData.title)}`,
        lang: "EN",
        word: wikiData.title,
        ipa: wikiData.pos ? `(${wikiData.pos})` : "",
        relation: "inherited",
        shift: "Searched word",
        note: wikiData.definition || "Fetched live from Wiktionary."
      }
    ];

    for (const c of wikiData.extractedCognates) {
      cognates.push({
        id: `live-${c.lang.toLowerCase()}-${normalizeQuery(c.word)}`,
        lang: c.lang,
        word: c.word,
        ipa: "",
        relation: c.lang === "LA" || c.lang === "GRC" ? "loan" : "inherited",
        shift: `${LANG_META[c.lang]?.name || c.lang} cognate`,
        note: `Cited in Wiktionary etymology for "${wikiData.title}".`
      });
    }

    return {
      id: `live-${normalizeQuery(wikiData.title)}`,
      pie: rootLabel,
      ascii: normalizeQuery(wikiData.title),
      gloss: wikiData.definition ? wikiData.definition.slice(0, 48) : "live Wiktionary entry",
      domain: "Live Lookup",
      pgmc: "",
      essay: wikiData.etymology,
      grimmTag: wikiData.pieRoot ? `PIE ${wikiData.pieRoot}` : "Live Etymology",
      isLiveTree: true,
      wikiUrl: wikiData.url,
      cognates
    };
  }

  // Search Orchestration (Live Wiktionary CORS + Offline Fallback)
  async function handleSearch(query) {
    const trimmed = query.trim();
    if (!trimmed) return;

    const offlineMatch = findOfflineMatch(trimmed);

    // Show immediate offline preview while querying Wiktionary live
    if (offlineMatch) {
      state.liveTree = null;
      state.mode = "tree";
      state.activeRootId = offlineMatch.root.id;
      state.selectedNodeId = offlineMatch.cognate ? offlineMatch.cognate.id : null;
      markDiscovered(offlineMatch.root.id);
    }

    setSourceStatus("loading", `Querying Wiktionary for "${trimmed}"…`);
    renderAll();

    try {
      const wiki = await fetchWiktionary(trimmed);
      state.liveEnrichment[wiki.title.toLowerCase()] = wiki;

      const matchedRoot = matchCuratedRootByPie(wiki.pieRoot) || (offlineMatch ? offlineMatch.root : null);

      if (matchedRoot) {
        state.liveTree = null;
        state.mode = "tree";
        state.activeRootId = matchedRoot.id;
        markDiscovered(matchedRoot.id);

        // Select matching cognate if present, else select or keep root
        const cogMatch = matchedRoot.cognates.find(
          (c) => normalizeQuery(cleanDisplayWord(c.word)) === normalizeQuery(wiki.title)
        );
        state.selectedNodeId = cogMatch ? cogMatch.id : null;
      } else {
        state.liveTree = buildLiveTreeFromWiktionary(wiki);
        state.mode = "tree";
        state.activeRootId = state.liveTree.id;
        state.selectedNodeId = state.liveTree.cognates[0]?.id || null;
      }

      setSourceStatus("live", `Wiktionary: ${wiki.title}`);
      playChime(659.25);
      syncHash();
      renderAll();
    } catch (_) {
      if (offlineMatch) {
        setSourceStatus("offline", "Wiktionary unreachable — showing curated atlas");
        playChime(523.25);
        syncHash();
        renderAll();
      } else {
        setSourceStatus("offline", `No offline or live match for "${trimmed}"`);
        renderFolioNotFound(trimmed);
      }
    }
  }

  async function enrichWordLive(word) {
    const clean = cleanDisplayWord(word);
    setSourceStatus("loading", `Fetching Wiktionary note for "${clean}"…`);
    try {
      const wiki = await fetchWiktionary(clean);
      state.liveEnrichment[clean.toLowerCase()] = wiki;
      setSourceStatus("live", `Live note loaded for "${wiki.title}"`);
      playChime(783.99);
      renderFolioCard();
    } catch (_) {
      setSourceStatus("offline", "Wiktionary unavailable — showing curated note");
    }
  }

  function setSourceStatus(mode, note = "") {
    state.sourceMode = mode;
    state.sourceNote = note;

    dom.sourceBadge.classList.remove("is-offline", "is-live", "is-loading");
    if (mode === "live") {
      dom.sourceBadge.classList.add("is-live");
      dom.sourceBadge.textContent = "Live Wiktionary data";
    } else if (mode === "loading") {
      dom.sourceBadge.classList.add("is-loading");
      dom.sourceBadge.textContent = "Querying Wiktionary…";
    } else {
      dom.sourceBadge.classList.add("is-offline");
      dom.sourceBadge.textContent = "Offline / Sample data";
    }
    dom.sourceBadge.title = note || dom.sourceBadge.textContent;
  }

  // Graph Layout & Force Relaxation Engine
  function buildGraphData() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }

    const cx = 450;
    const cy = 310;

    if (state.mode === "atlas") {
      const count = PIE_ROOTS.length;
      const nodes = PIE_ROOTS.map((root, i) => {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        const ring = i % 2 === 0 ? 185 : 255;
        return {
          id: root.id,
          type: "atlas-root",
          root,
          x: cx + Math.cos(angle) * ring * 1.25,
          y: cy + Math.sin(angle) * ring * 0.92,
          targetX: cx + Math.cos(angle) * ring * 1.25,
          targetY: cy + Math.sin(angle) * ring * 0.92,
          vx: 0,
          vy: 0,
          r: 44
        };
      });

      const nodeMap = new Map(nodes.map((n) => [n.id, n]));
      const edges = ATLAS_LINKS.map(([a, b], idx) => ({
        id: `atlas-e-${idx}`,
        source: nodeMap.get(a),
        target: nodeMap.get(b),
        relation: "inherited",
        label: ""
      })).filter((e) => e.source && e.target);

      state.nodes = nodes;
      state.edges = edges;
      return;
    }

    // Root Tree mode
    const root = getActiveRoot();
    const nodes = [
      {
        id: root.id,
        type: "root",
        root,
        x: cx,
        y: cy,
        targetX: cx,
        targetY: cy,
        vx: 0,
        vy: 0,
        r: 52,
        fixed: true
      }
    ];

    const cogs = root.cognates;
    const total = cogs.length;
    // Order cognates smoothly by language family around the circle
    const branchOrder = { Germanic: 0, Italic: 1, Hellenic: 2, "Indo-Iranian": 3, Etymology: 4 };
    const sorted = [...cogs].sort((a, b) => {
      const ba = branchOrder[LANG_META[a.lang]?.branch || "Etymology"] ?? 5;
      const bb = branchOrder[LANG_META[b.lang]?.branch || "Etymology"] ?? 5;
      return ba - bb;
    });

    sorted.forEach((cog, idx) => {
      const angle = (idx / Math.max(total, 1)) * Math.PI * 2 - Math.PI * 0.72;
      const radiusX = cog.relation === "loan" ? 275 : 225;
      const radiusY = cog.relation === "loan" ? 215 : 185;
      const tx = cx + Math.cos(angle) * radiusX;
      const ty = cy + Math.sin(angle) * radiusY;

      nodes.push({
        id: cog.id,
        type: "cognate",
        cog,
        root,
        x: prefersReducedMotion ? tx : cx + Math.cos(angle) * 65,
        y: prefersReducedMotion ? ty : cy + Math.sin(angle) * 65,
        targetX: tx,
        targetY: ty,
        vx: 0,
        vy: 0,
        r: 58
      });
    });

    const centerNode = nodes[0];
    const edges = nodes.slice(1).map((n) => ({
      id: `e-${n.id}`,
      source: centerNode,
      target: n,
      relation: n.cog.relation,
      label: n.cog.shift || ""
    }));

    state.nodes = nodes;
    state.edges = edges;
  }

  function stepPhysics() {
    const nodes = state.nodes;
    let totalEnergy = 0;

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      if (a.fixed || state.dragNode === a) continue;

      // Spring toward radial target
      const dxTarget = a.targetX - a.x;
      const dyTarget = a.targetY - a.y;
      a.vx += dxTarget * 0.085;
      a.vy += dyTarget * 0.085;

      // Soft node-node repulsion to prevent overlap
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distSq = dx * dx + dy * dy + 0.01;
        const minDist = a.r + b.r + 18;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const push = ((minDist - dist) / minDist) * 2.2;
          a.vx += (dx / dist) * push;
          a.vy += (dy / dist) * push;
        }
      }

      a.vx *= 0.78;
      a.vy *= 0.78;
      a.x += a.vx;
      a.y += a.vy;
      totalEnergy += Math.abs(a.vx) + Math.abs(a.vy);
    }

    updateGraphPositions();

    if (totalEnergy > 0.22 || state.dragNode) {
      state.rafId = requestAnimationFrame(stepPhysics);
    } else {
      state.rafId = null;
    }
  }

  function startPhysicsLoop() {
    if (prefersReducedMotion) {
      // Settle synchronously without animation loop
      for (let iter = 0; iter < 30; iter++) {
        for (const n of state.nodes) {
          if (!n.fixed) {
            n.x = n.targetX;
            n.y = n.targetY;
          }
        }
      }
      updateGraphPositions();
      return;
    }
    if (!state.rafId) {
      state.rafId = requestAnimationFrame(stepPhysics);
    }
  }

  // SVG Rendering
  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function applyViewportTransform() {
    const { x, y, scale } = state.view;
    dom.viewportGroup.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
  }

  function renderGraph() {
    buildGraphData();
    dom.layerRings.innerHTML = "";
    dom.layerEdges.innerHTML = "";
    dom.layerNodes.innerHTML = "";

    const activeGrimm = state.grimmOpen ? GRIMM_STEPS[state.grimmStep] : null;
    const grimmHits = new Set(activeGrimm ? activeGrimm.highlightIds : []);

    // Guide rings
    if (state.mode === "tree") {
      dom.layerRings.appendChild(createSvgEl("ellipse", { cx: 450, cy: 310, rx: 225, ry: 185, class: "ring-guide" }));
      dom.layerRings.appendChild(createSvgEl("ellipse", { cx: 450, cy: 310, rx: 285, ry: 228, class: "ring-guide", opacity: "0.5" }));
    } else {
      dom.layerRings.appendChild(createSvgEl("ellipse", { cx: 450, cy: 310, rx: 230, ry: 170, class: "ring-guide" }));
      dom.layerRings.appendChild(createSvgEl("ellipse", { cx: 450, cy: 310, rx: 320, ry: 235, class: "ring-guide", opacity: "0.5" }));
    }

    // Edges
    for (const edge of state.edges) {
      const g = createSvgEl("g", { class: "edge-group" });
      const isHit = grimmHits.has(edge.target.id) || state.selectedNodeId === edge.target.id;
      const cls = [
        "edge-line",
        edge.relation === "grimm" ? "edge-grimm" : edge.relation === "loan" ? "edge-loan" : "edge-inherited",
        isHit ? "edge-highlighted" : ""
      ]
        .filter(Boolean)
        .join(" ");

      const line = createSvgEl("path", {
        class: cls,
        "marker-end": edge.relation === "grimm" ? "url(#arrow-grimm)" : ""
      });
      edge.pathEl = line;
      g.appendChild(line);

      if (edge.label && (edge.relation === "grimm" || edge.relation === "loan")) {
        const pillW = Math.max(46, edge.label.length * 6.2 + 12);
        const pillRect = createSvgEl("rect", {
          width: pillW,
          height: 17,
          rx: 3,
          class: `edge-pill-bg ${edge.relation === "loan" ? "is-loan" : ""}`
        });
        const pillText = createSvgEl("text", {
          class: `edge-pill-text ${edge.relation === "loan" ? "is-loan" : ""}`
        });
        pillText.textContent = edge.label;
        edge.pillRect = pillRect;
        edge.pillText = pillText;
        edge.pillW = pillW;
        g.appendChild(pillRect);
        g.appendChild(pillText);
      }

      dom.layerEdges.appendChild(g);
    }

    // Nodes
    for (const node of state.nodes) {
      const g = createSvgEl("g", {
        class: "graph-node",
        tabindex: "0",
        role: "button",
        "aria-label":
          node.type === "cognate"
            ? `${LANG_META[node.cog.lang]?.name || node.cog.lang} cognate ${node.cog.word}`
            : `Proto-Indo-European root ${node.root.pie} meaning ${node.root.gloss}`
      });

      if (node.type === "root" || node.type === "atlas-root") {
        const outerR = node.type === "root" ? 50 : 40;
        const innerR = node.type === "root" ? 42 : 34;

        if (node.type === "atlas-root" && node.id === state.activeRootId) {
          g.classList.add("is-atlas-active");
        }

        g.appendChild(createSvgEl("circle", { r: outerR, class: "node-circle-outer" }));
        g.appendChild(createSvgEl("circle", { r: innerR, class: "node-circle-inner" }));

        const pieTxt = createSvgEl("text", { y: -2, class: "root-pie-label" });
        pieTxt.textContent = node.root.pie;
        if (node.type === "atlas-root") pieTxt.setAttribute("font-size", "13.5");
        g.appendChild(pieTxt);

        const glossTxt = createSvgEl("text", { y: 15, class: "root-gloss-label" });
        glossTxt.textContent = `"${node.root.gloss}"`;
        g.appendChild(glossTxt);
      } else {
        const cog = node.cog;
        if (state.selectedNodeId === cog.id) g.classList.add("is-selected");
        if (grimmHits.has(cog.id)) g.classList.add("is-grimm-hit");

        const displayWord = cog.word;
        const cardW = Math.max(114, Math.min(182, displayWord.length * 7.8 + 30));
        const cardH = 48;
        node.cardW = cardW;
        node.cardH = cardH;

        g.appendChild(
          createSvgEl("rect", {
            x: -cardW / 2,
            y: -cardH / 2,
            width: cardW,
            height: cardH,
            rx: 4,
            class: "node-card-rect"
          })
        );

        const tag = createSvgEl("text", {
          x: -cardW / 2 + 8,
          y: -9,
          class: "node-lang-tag"
        });
        tag.textContent = `${cog.lang} · ${LANG_META[cog.lang]?.branch || ""}`;
        g.appendChild(tag);

        const wordText = createSvgEl("text", {
          x: -cardW / 2 + 8,
          y: 9,
          class: "node-word-text"
        });
        wordText.textContent = displayWord;
        g.appendChild(wordText);

        if (cog.ipa) {
          const sub = createSvgEl("text", {
            x: -cardW / 2 + 8,
            y: 20,
            class: "node-sub-text"
          });
          sub.textContent = cog.ipa;
          g.appendChild(sub);
        }
      }

      bindNodeEvents(g, node);
      node.el = g;
      dom.layerNodes.appendChild(g);
    }

    applyViewportTransform();
    startPhysicsLoop();
  }

  function updateGraphPositions() {
    for (const node of state.nodes) {
      if (node.el) {
        node.el.setAttribute("transform", `translate(${node.x.toFixed(1)} ${node.y.toFixed(1)})`);
      }
    }

    for (const edge of state.edges) {
      const sx = edge.source.x;
      const sy = edge.source.y;
      const tx = edge.target.x;
      const ty = edge.target.y;

      // Subtle quadratic curve for organic philology broadsheet arc
      const mx = (sx + tx) / 2;
      const my = (sy + ty) / 2;
      const dx = tx - sx;
      const dy = ty - sy;
      const len = Math.hypot(dx, dy) || 1;
      const offset = edge.relation === "loan" ? 18 : -10;
      const cx = mx + (-dy / len) * offset;
      const cy = my + (dx / len) * offset;

      // Shorten endpoint slightly so arrow/line meets node border cleanly
      const trimDist = edge.target.type === "cognate" ? 30 : 44;
      const endX = tx - (dx / len) * Math.min(trimDist, len * 0.35);
      const endY = ty - (dy / len) * Math.min(trimDist, len * 0.35);

      edge.pathEl.setAttribute("d", `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`);

      if (edge.pillRect && edge.pillText) {
        const px = 0.25 * sx + 0.5 * cx + 0.25 * endX;
        const py = 0.25 * sy + 0.5 * cy + 0.25 * endY;
        edge.pillRect.setAttribute("x", (px - edge.pillW / 2).toFixed(1));
        edge.pillRect.setAttribute("y", (py - 8.5).toFixed(1));
        edge.pillText.setAttribute("x", px.toFixed(1));
        edge.pillText.setAttribute("y", py.toFixed(1));
      }
    }
  }

  // Pointer Events for Node Drag + Pan/Zoom
  function clientToSvg(clientX, clientY) {
    const rect = dom.svg.getBoundingClientRect();
    const vb = dom.svg.viewBox.baseVal;
    const sx = ((clientX - rect.left) / rect.width) * vb.width;
    const sy = ((clientY - rect.top) / rect.height) * vb.height;
    return {
      x: (sx - state.view.x) / state.view.scale,
      y: (sy - state.view.y) / state.view.scale,
      screenX: sx,
      screenY: sy
    };
  }

  function bindNodeEvents(el, node) {
    let downPt = null;
    let moved = false;

    el.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      downPt = clientToSvg(e.clientX, e.clientY);
      moved = false;
      if (!node.fixed) {
        state.dragNode = node;
      }
    });

    el.addEventListener("pointermove", (e) => {
      if (state.dragNode !== node || !downPt) return;
      const pt = clientToSvg(e.clientX, e.clientY);
      if (Math.hypot(pt.x - downPt.x, pt.y - downPt.y) > 4) {
        moved = true;
      }
      node.x = pt.x;
      node.y = pt.y;
      node.targetX = pt.x;
      node.targetY = pt.y;
      updateGraphPositions();
    });

    el.addEventListener("pointerup", (e) => {
      if (state.dragNode === node) {
        state.dragNode = null;
      }
      downPt = null;
      if (!moved) {
        activateNode(node);
      }
    });

    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activateNode(node);
      }
    });
  }

  function activateNode(node) {
    if (node.type === "atlas-root") {
      state.liveTree = null;
      state.mode = "tree";
      state.activeRootId = node.root.id;
      state.selectedNodeId = null;
      setSourceStatus("offline", "Curated Proto-Indo-European atlas");
      markDiscovered(node.root.id);
      playChime(523.25);
      syncHash();
      renderAll();
      return;
    }

    if (node.type === "root") {
      state.selectedNodeId = null;
      playChime(523.25);
      syncHash();
      renderGraphSelectionOnly();
      renderFolioCard();
      return;
    }

    if (node.type === "cognate") {
      state.selectedNodeId = node.cog.id;
      const freq = LANG_META[node.cog.lang]?.tone || 659.25;
      playChime(freq);
      syncHash();
      renderGraphSelectionOnly();
      renderFolioCard();
    }
  }

  function renderGraphSelectionOnly() {
    const activeGrimm = state.grimmOpen ? GRIMM_STEPS[state.grimmStep] : null;
    const grimmHits = new Set(activeGrimm ? activeGrimm.highlightIds : []);

    for (const node of state.nodes) {
      if (!node.el || node.type !== "cognate") continue;
      node.el.classList.toggle("is-selected", state.selectedNodeId === node.id);
      node.el.classList.toggle("is-grimm-hit", grimmHits.has(node.id));
    }
    for (const edge of state.edges) {
      if (!edge.pathEl) continue;
      const hit = grimmHits.has(edge.target.id) || state.selectedNodeId === edge.target.id;
      edge.pathEl.classList.toggle("edge-highlighted", hit);
    }
  }

  function initStagePanZoom() {
    dom.svgWrap.addEventListener("pointerdown", (e) => {
      if (state.dragNode) return;
      dom.svgWrap.classList.add("is-panning");
      state.panDrag = {
        startX: e.clientX,
        startY: e.clientY,
        origX: state.view.x,
        origY: state.view.y
      };
    });

    window.addEventListener("pointermove", (e) => {
      if (!state.panDrag) return;
      const rect = dom.svg.getBoundingClientRect();
      const vb = dom.svg.viewBox.baseVal;
      const scaleRatioX = vb.width / rect.width;
      const scaleRatioY = vb.height / rect.height;
      state.view.x = state.panDrag.origX + (e.clientX - state.panDrag.startX) * scaleRatioX;
      state.view.y = state.panDrag.origY + (e.clientY - state.panDrag.startY) * scaleRatioY;
      applyViewportTransform();
    });

    window.addEventListener("pointerup", () => {
      state.panDrag = null;
      dom.svgWrap.classList.remove("is-panning");
    });

    dom.svgWrap.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        zoomAt(factor, e.clientX, e.clientY);
      },
      { passive: false }
    );

    dom.zoomIn.addEventListener("click", () => zoomCenter(1.18));
    dom.zoomOut.addEventListener("click", () => zoomCenter(0.84));
    dom.zoomReset.addEventListener("click", () => {
      state.view = { x: 0, y: 0, scale: 1 };
      applyViewportTransform();
    });
  }

  function zoomAt(factor, clientX, clientY) {
    const pt = clientToSvg(clientX, clientY);
    const nextScale = Math.max(0.55, Math.min(2.2, state.view.scale * factor));
    const ratio = nextScale / state.view.scale;
    state.view.x = pt.screenX - (pt.screenX - state.view.x) * ratio;
    state.view.y = pt.screenY - (pt.screenY - state.view.y) * ratio;
    state.view.scale = nextScale;
    applyViewportTransform();
  }

  function zoomCenter(factor) {
    const rect = dom.svg.getBoundingClientRect();
    zoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  // UI Renderers
  function renderRootChips() {
    dom.rootChips.innerHTML = "";
    for (const root of PIE_ROOTS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `root-chip ${state.activeRootId === root.id && !state.liveTree ? "active" : ""}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", state.activeRootId === root.id ? "true" : "false");

      const pieSpan = document.createElement("span");
      pieSpan.className = "chip-pie";
      pieSpan.textContent = root.pie;

      const glossSpan = document.createElement("span");
      glossSpan.className = "chip-gloss";
      glossSpan.textContent = root.gloss;

      btn.appendChild(pieSpan);
      btn.appendChild(glossSpan);

      btn.addEventListener("click", () => {
        state.liveTree = null;
        state.mode = "tree";
        state.activeRootId = root.id;
        state.selectedNodeId = null;
        state.view = { x: 0, y: 0, scale: 1 };
        setSourceStatus("offline", "Curated Proto-Indo-European atlas");
        markDiscovered(root.id);
        playChime(523.25);
        syncHash();
        renderAll();
      });

      dom.rootChips.appendChild(btn);
    }
  }

  function renderModeButtons() {
    dom.modeTree.classList.toggle("active", state.mode === "tree");
    dom.modeTree.setAttribute("aria-pressed", state.mode === "tree" ? "true" : "false");

    dom.modeAtlas.classList.toggle("active", state.mode === "atlas");
    dom.modeAtlas.setAttribute("aria-pressed", state.mode === "atlas" ? "true" : "false");

    dom.grimmToggle.setAttribute("aria-pressed", state.grimmOpen ? "true" : "false");
    dom.grimmBar.hidden = !state.grimmOpen;

    dom.stageHint.textContent =
      state.mode === "atlas"
        ? "16-Root Constellation · Click any root medallion to open its tree"
        : "Click any node to inspect · Drag nodes or pan canvas";
  }

  function renderGrimmBar() {
    if (!state.grimmOpen) return;

    dom.grimmSteps.innerHTML = "";
    GRIMM_STEPS.forEach((step, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `grimm-step-btn ${idx === state.grimmStep ? "active" : ""}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", idx === state.grimmStep ? "true" : "false");

      const code = document.createElement("span");
      code.className = "grimm-step-code";
      code.textContent = `${idx + 1}. ${step.code}`;
      btn.appendChild(code);

      btn.addEventListener("click", () => selectGrimmStep(idx));
      dom.grimmSteps.appendChild(btn);
    });

    const cur = GRIMM_STEPS[state.grimmStep];
    dom.grimmDetail.innerHTML = "";

    const left = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = cur.title + " — ";
    left.appendChild(strong);
    left.appendChild(document.createTextNode(cur.detail));

    const formula = document.createElement("span");
    formula.className = "grimm-formula";
    formula.textContent = cur.formula;

    dom.grimmDetail.appendChild(left);
    dom.grimmDetail.appendChild(formula);
  }

  function selectGrimmStep(idx) {
    const wrapped = (idx + GRIMM_STEPS.length) % GRIMM_STEPS.length;
    state.grimmStep = wrapped;
    const step = GRIMM_STEPS[wrapped];

    state.liveTree = null;
    state.mode = "tree";
    state.activeRootId = step.rootId;
    state.selectedNodeId = step.highlightIds[0] || null;
    setSourceStatus("offline", "Grimm's Law walkthrough (curated atlas)");
    markDiscovered(step.rootId);
    playChime(523.25 + wrapped * 72);
    syncHash();
    renderAll();
  }

  function isBookmarked(itemId) {
    return state.bookmarks.some((b) => b.id === itemId);
  }

  function toggleBookmark(entry) {
    const idx = state.bookmarks.findIndex((b) => b.id === entry.id);
    if (idx >= 0) {
      state.bookmarks.splice(idx, 1);
    } else {
      state.bookmarks.unshift(entry);
    }
    savePersistence();
    renderDiscoveryDrawer();
    renderFolioCard();
  }

  function renderDiscoveryDrawer() {
    const count = state.discovered.size;
    dom.discoveryCount.textContent = `${count}/${PIE_ROOTS.length}`;
    dom.discoveredTotal.textContent = String(count);

    dom.discoveredList.innerHTML = "";
    for (const root of PIE_ROOTS) {
      const pill = document.createElement("button");
      pill.type = "button";
      const found = state.discovered.has(root.id);
      pill.className = `discovered-pill ${found ? "is-found" : ""}`;
      pill.textContent = `${root.pie} (${root.gloss})`;
      pill.addEventListener("click", () => {
        state.liveTree = null;
        state.mode = "tree";
        state.activeRootId = root.id;
        state.selectedNodeId = null;
        markDiscovered(root.id);
        syncHash();
        renderAll();
      });
      dom.discoveredList.appendChild(pill);
    }

    dom.bookmarkTotal.textContent = String(state.bookmarks.length);
    dom.bookmarkList.innerHTML = "";
    if (state.bookmarks.length === 0) {
      const p = document.createElement("p");
      p.className = "bookmark-empty";
      p.textContent = "No bookmarked words yet. Select any word or root and click Bookmark.";
      dom.bookmarkList.appendChild(p);
    } else {
      for (const bm of state.bookmarks) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "bookmark-pill";
        btn.textContent = `${bm.word} (${bm.lang})`;
        btn.addEventListener("click", () => {
          const r = PIE_ROOTS.find((item) => item.id === bm.rootId);
          if (r) {
            state.liveTree = null;
            state.mode = "tree";
            state.activeRootId = r.id;
            state.selectedNodeId = bm.id === r.id ? null : bm.id;
            markDiscovered(r.id);
            syncHash();
            renderAll();
          } else {
            handleSearch(bm.word);
          }
        });
        dom.bookmarkList.appendChild(btn);
      }
    }
  }

  function renderFolioNotFound(query) {
    dom.folioCard.innerHTML = "";
    const head = document.createElement("div");
    head.className = "folio-head";

    const kicker = document.createElement("span");
    kicker.className = "folio-kicker";
    kicker.textContent = "Lookup Result · Offline / Sample data";

    const h2 = document.createElement("h2");
    h2.className = "folio-word";
    h2.textContent = `"${query}" not found`;

    const p = document.createElement("p");
    p.className = "folio-gloss";
    p.textContent = "Wiktionary was unreachable or returned no English entry, and no curated cognate matched.";

    head.appendChild(kicker);
    head.appendChild(h2);
    head.appendChild(p);
    dom.folioCard.appendChild(head);

    const hint = document.createElement("p");
    hint.textContent = "Try searching an English word when online (e.g. brother, night, heart) or explore one of the 16 Proto-Indo-European roots above.";
    dom.folioCard.appendChild(hint);
  }

  function renderFolioCard() {
    const root = getActiveRoot();
    const selectedCog = state.selectedNodeId
      ? root.cognates.find((c) => c.id === state.selectedNodeId) || null
      : null;

    dom.folioCard.innerHTML = "";

    // Header
    const head = document.createElement("div");
    head.className = "folio-head";

    const kickerRow = document.createElement("div");
    kickerRow.className = "folio-kicker-row";

    const kicker = document.createElement("span");
    kicker.className = "folio-kicker";
    kicker.textContent = selectedCog
      ? `${LANG_META[selectedCog.lang]?.name || selectedCog.lang} · Reflex of ${root.pie}`
      : `Proto-Indo-European Root · ${root.domain}`;

    const tag = document.createElement("span");
    tag.className = "lang-badge";
    tag.textContent = selectedCog ? selectedCog.lang : "PIE";

    kickerRow.appendChild(kicker);
    kickerRow.appendChild(tag);

    const titleRow = document.createElement("div");
    titleRow.className = "folio-title-row";

    const titleEl = document.createElement("h2");
    titleEl.className = "folio-word";
    titleEl.textContent = selectedCog ? selectedCog.word : root.pie;

    titleRow.appendChild(titleEl);

    const ipaText = selectedCog ? selectedCog.ipa : root.pgmc ? `PGmc ${root.pgmc}` : "";
    if (ipaText) {
      const ipaEl = document.createElement("span");
      ipaEl.className = "folio-ipa";
      ipaEl.textContent = ipaText;
      titleRow.appendChild(ipaEl);
    }

    const glossEl = document.createElement("p");
    glossEl.className = "folio-gloss";
    glossEl.textContent = selectedCog
      ? `Meaning: "${root.gloss}" (${selectedCog.shift || "cognate"})`
      : `Gloss: "${root.gloss}" · ${root.cognates.length} mapped cognates`;

    head.appendChild(kickerRow);
    head.appendChild(titleRow);
    head.appendChild(glossEl);
    dom.folioCard.appendChild(head);

    // Action Buttons
    const actions = document.createElement("div");
    actions.className = "folio-actions";

    const bmEntry = selectedCog
      ? { id: selectedCog.id, word: cleanDisplayWord(selectedCog.word), lang: selectedCog.lang, rootId: root.id, pie: root.pie, gloss: root.gloss }
      : { id: root.id, word: root.pie, lang: "PIE", rootId: root.id, pie: root.pie, gloss: root.gloss };

    const bmBtn = document.createElement("button");
    bmBtn.type = "button";
    bmBtn.className = `action-btn ${isBookmarked(bmEntry.id) ? "is-active" : ""}`;
    bmBtn.textContent = isBookmarked(bmEntry.id) ? "★ Bookmarked" : "☆ Bookmark";
    bmBtn.addEventListener("click", () => toggleBookmark(bmEntry));
    actions.appendChild(bmBtn);

    const shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.className = "action-btn";
    shareBtn.textContent = "Copy Share Link";
    shareBtn.addEventListener("click", () => {
      syncHash();
      const url = window.location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          shareBtn.textContent = "Link Copied";
          setTimeout(() => {
            shareBtn.textContent = "Copy Share Link";
          }, 1500);
        }).catch(() => {});
      }
    });
    actions.appendChild(shareBtn);

    if (selectedCog) {
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "action-btn";
      backBtn.textContent = `↑ Back to ${root.pie}`;
      backBtn.addEventListener("click", () => {
        state.selectedNodeId = null;
        renderGraphSelectionOnly();
        renderFolioCard();
      });
      actions.appendChild(backBtn);

      if (selectedCog.lang === "EN" && !root.isLiveTree) {
        const enrichBtn = document.createElement("button");
        enrichBtn.type = "button";
        enrichBtn.className = "action-btn";
        enrichBtn.textContent = "Fetch Wiktionary Note";
        enrichBtn.addEventListener("click", () => enrichWordLive(selectedCog.word));
        actions.appendChild(enrichBtn);
      }
    }

    dom.folioCard.appendChild(actions);

    // Selected cognate callout OR root essay
    if (selectedCog) {
      const box = document.createElement("div");
      box.className = `callout-box ${selectedCog.relation === "loan" ? "is-sage" : ""}`;
      const cTitle = document.createElement("span");
      cTitle.className = "callout-title";
      cTitle.textContent =
        selectedCog.relation === "grimm"
          ? `Grimm's Law Sound Shift (${selectedCog.shift})`
          : selectedCog.relation === "loan"
          ? `Borrowing Path (${selectedCog.shift})`
          : `Inherited Reflex (${selectedCog.shift || "Direct"})`;

      const cBody = document.createElement("div");
      cBody.textContent = selectedCog.note;
      box.appendChild(cTitle);
      box.appendChild(cBody);
      dom.folioCard.appendChild(box);

      // Show live Wiktionary enrichment if cached for this word
      const cacheKey = cleanDisplayWord(selectedCog.word).toLowerCase();
      const wiki = state.liveEnrichment[cacheKey];
      if (wiki) {
        const wBox = document.createElement("div");
        wBox.className = "callout-box is-sage";
        const wTitle = document.createElement("span");
        wTitle.className = "callout-title";
        wTitle.textContent = "Live Wiktionary Extract";
        const wText = document.createElement("div");
        wText.textContent = `${wiki.definition ? wiki.definition + " — " : ""}${wiki.etymology.slice(0, 260)}${wiki.etymology.length > 260 ? "…" : ""}`;
        const wLink = document.createElement("a");
        wLink.href = wiki.url;
        wLink.target = "_blank";
        wLink.rel = "noopener noreferrer";
        wLink.textContent = "Open on en.wiktionary.org ↗";
        wLink.className = "live-note-meta";
        wBox.appendChild(wTitle);
        wBox.appendChild(wText);
        wBox.appendChild(document.createElement("br"));
        wBox.appendChild(wLink);
        dom.folioCard.appendChild(wBox);
      }
    }

    const essay = document.createElement("p");
    essay.className = "folio-essay";
    essay.textContent = root.essay;
    dom.folioCard.appendChild(essay);

    if (root.wikiUrl) {
      const link = document.createElement("a");
      link.href = root.wikiUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "live-note-meta";
      link.textContent = "Source: English Wiktionary entry ↗";
      dom.folioCard.appendChild(link);
    }

    // Cognate Table
    const table = document.createElement("table");
    table.className = "cognate-table";
    const thead = document.createElement("thead");
    const trHead = document.createElement("tr");
    ["Lang", "Cognate", "Path / Shift"].forEach((col) => {
      const th = document.createElement("th");
      th.textContent = col;
      trHead.appendChild(th);
    });
    thead.appendChild(trHead);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const cog of root.cognates) {
      const tr = document.createElement("tr");
      tr.className = `cognate-row ${state.selectedNodeId === cog.id ? "is-selected" : ""}`;

      const tdLang = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "lang-badge";
      badge.textContent = cog.lang;
      tdLang.appendChild(badge);

      const tdWord = document.createElement("td");
      const strong = document.createElement("strong");
      strong.textContent = cog.word;
      tdWord.appendChild(strong);
      if (cog.ipa) {
        const br = document.createElement("div");
        br.className = "live-note-meta";
        br.textContent = cog.ipa;
        tdWord.appendChild(br);
      }

      const tdShift = document.createElement("td");
      const sTag = document.createElement("span");
      sTag.className = `shift-tag ${cog.relation === "loan" ? "is-loan" : ""}`;
      sTag.textContent = cog.shift || "Inherited";
      tdShift.appendChild(sTag);

      tr.appendChild(tdLang);
      tr.appendChild(tdWord);
      tr.appendChild(tdShift);

      tr.addEventListener("click", () => {
        state.selectedNodeId = cog.id;
        playChime(LANG_META[cog.lang]?.tone || 659.25);
        syncHash();
        renderGraphSelectionOnly();
        renderFolioCard();
      });

      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    dom.folioCard.appendChild(table);
  }

  // Hash Sync
  function syncHash() {
    const root = getActiveRoot();
    if (root.isLiveTree) {
      const w = encodeURIComponent(root.ascii);
      history.replaceState(null, "", `#word=${w}`);
      return;
    }
    let hash = `#root=${encodeURIComponent(root.ascii)}`;
    if (state.selectedNodeId) {
      const cog = root.cognates.find((c) => c.id === state.selectedNodeId);
      if (cog) {
        hash += `&word=${encodeURIComponent(normalizeQuery(cleanDisplayWord(cog.word)))}`;
      }
    }
    if (state.grimmOpen) {
      hash += `&grimm=${state.grimmStep + 1}`;
    }
    history.replaceState(null, "", hash);
  }

  function applyHashOnLoad() {
    const raw = window.location.hash.replace(/^#/, "");
    if (!raw) return;
    const params = new URLSearchParams(raw);
    const rootParam = params.get("root");
    const wordParam = params.get("word");
    const grimmParam = params.get("grimm");

    if (grimmParam) {
      const idx = parseInt(grimmParam, 10) - 1;
      if (!Number.isNaN(idx) && idx >= 0 && idx < GRIMM_STEPS.length) {
        state.grimmOpen = true;
        state.grimmStep = idx;
      }
    }

    if (rootParam) {
      const match = PIE_ROOTS.find((r) => r.ascii === rootParam || r.id === rootParam);
      if (match) {
        state.activeRootId = match.id;
        markDiscovered(match.id);
        if (wordParam) {
          const cog = match.cognates.find(
            (c) => normalizeQuery(cleanDisplayWord(c.word)) === normalizeQuery(wordParam)
          );
          if (cog) state.selectedNodeId = cog.id;
        }
        return;
      }
    }

    if (wordParam) {
      const match = findOfflineMatch(wordParam);
      if (match) {
        state.activeRootId = match.root.id;
        state.selectedNodeId = match.cognate ? match.cognate.id : null;
        markDiscovered(match.root.id);
      } else {
        // Attempt live Wiktionary lookup for deep-linked unknown word
        handleSearch(wordParam);
      }
    }
  }

  function renderAll() {
    renderModeButtons();
    renderRootChips();
    renderGrimmBar();
    renderDiscoveryDrawer();
    renderGraph();
    renderFolioCard();
  }

  function bindEvents() {
    dom.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleSearch(dom.searchInput.value);
    });

    dom.modeTree.addEventListener("click", () => {
      state.mode = "tree";
      state.view = { x: 0, y: 0, scale: 1 };
      playChime(523.25);
      renderAll();
    });

    dom.modeAtlas.addEventListener("click", () => {
      state.mode = "atlas";
      state.view = { x: 0, y: 0, scale: 1 };
      playChime(587.33);
      renderAll();
    });

    dom.grimmToggle.addEventListener("click", () => {
      state.grimmOpen = !state.grimmOpen;
      if (state.grimmOpen) {
        selectGrimmStep(state.grimmStep);
      } else {
        syncHash();
        renderAll();
      }
    });

    dom.grimmPrev.addEventListener("click", () => selectGrimmStep(state.grimmStep - 1));
    dom.grimmNext.addEventListener("click", () => selectGrimmStep(state.grimmStep + 1));
    dom.grimmClose.addEventListener("click", () => {
      state.grimmOpen = false;
      syncHash();
      renderAll();
    });

    dom.audioToggle.addEventListener("click", () => {
      state.audioEnabled = !state.audioEnabled;
      if (state.audioEnabled) {
        ensureAudioContext();
        playChime(659.25);
      }
      savePersistence();
      updateAudioButton();
    });

    dom.logToggle.addEventListener("click", () => {
      const isHidden = dom.discoveryDrawer.hidden;
      dom.discoveryDrawer.hidden = !isHidden;
      dom.logToggle.setAttribute("aria-expanded", isHidden ? "true" : "false");
    });

    dom.clearLogBtn.addEventListener("click", () => {
      state.discovered = new Set([state.activeRootId]);
      state.bookmarks = [];
      savePersistence();
      renderDiscoveryDrawer();
      renderFolioCard();
    });

    window.addEventListener("hashchange", () => {
      applyHashOnLoad();
      renderAll();
    });
  }

  function updateAudioButton() {
    dom.audioToggle.setAttribute("aria-pressed", state.audioEnabled ? "true" : "false");
    dom.audioLabel.textContent = state.audioEnabled ? "Chime: On" : "Chime: Off";
  }

  // Initialize
  function init() {
    loadPersistence();
    updateAudioButton();
    applyHashOnLoad();
    setSourceStatus("offline", "Curated Proto-Indo-European atlas");
    initStagePanZoom();
    bindEvents();
    renderAll();
  }

  init();
})();
