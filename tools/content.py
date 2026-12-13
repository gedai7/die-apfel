# Die Apfel – content for the treatment pages (German). Edit here, then run: python3 tools/build_pages.py
# Wording avoids healing promises: "kann", "unterstützt", "fördert".

TREATMENTS = [
    {
        "slug": "faszienmassage", "ids": ["t1"], "name": "Faszienmassage", "img": "faszienmassage.jpg",
        "group": "Therapeutisch", "options": [("75 Min.", 175)],
        "reel": "C38imuMK63_",
        "lead": "Langsame, tiefe Griffe lösen verklebtes Bindegewebe – für mehr Beweglichkeit in Rücken, Nacken und Beinen.",
        "short": ["Löst Verklebungen im Bindegewebe", "Mehr Beweglichkeit in Rücken und Nacken", "Schnellere Erholung nach Sport"],
        "benefits": [
            ("Mehr Beweglichkeit", "Verklebte Faszien werden gelöst, Muskeln gleiten wieder besser gegeneinander – Bewegungen fühlen sich freier an."),
            ("Weniger Verspannung", "Kann hartnäckige Spannungen in Rücken, Nacken und Schultern lindern, die bei klassischer Massage zurückkehren."),
            ("Regeneration", "Unterstützt die Erholung nach Skitagen, Bergtouren oder Training."),
            ("Bessere Haltung", "Ein entspanntes Fasziennetz hilft, aufrechter und mit weniger Kraftaufwand zu sitzen und zu stehen."),
        ],
        "for": "Sportlich Aktive, Menschen mit viel Schreibtischarbeit und alle, die sich «steif» fühlen.",
        "flow": "Nach einem kurzen Gespräch arbeitet Daniela mit langsamem, gezieltem Druck und wenig Öl. Die Griffe sind tief, aber nie hastig – Sie sagen jederzeit, wie viel Druck angenehm ist.",
        "tip": "Trinken Sie nach der Behandlung ausreichend Wasser und planen Sie, wenn möglich, keine intensive Belastung direkt danach.",
    },
    {
        "slug": "klassische-massage", "ids": ["t2", "t3"], "name": "Klassische Massage", "img": "klassische-massage.jpg",
        "group": "Therapeutisch", "options": [("50 Min.", 130), ("75 Min.", 175)],
        "reel": "C30ehrhKx6V",
        "lead": "Die bewährte Ganzkörper- oder Teilmassage gegen Verspannungen. In 75 Minuten mit Zeit für Problemzonen.",
        "short": ["Löst Muskelverspannungen", "Fördert die Durchblutung", "Baut Stress ab"],
        "benefits": [
            ("Entspannte Muskeln", "Knetende und streichende Griffe lösen Verhärtungen und Verspannungen."),
            ("Bessere Durchblutung", "Die Massage fördert die Durchblutung von Haut und Muskulatur und wärmt spürbar."),
            ("Weniger Stress", "Ruhe, Wärme und Berührung helfen dem Nervensystem, herunterzufahren."),
            ("Besserer Schlaf", "Viele Gäste schlafen nach der Massage tiefer und fühlen sich am nächsten Tag erholter."),
        ],
        "for": "Alle, die abschalten und Verspannungen loswerden möchten – auch ideal für die erste Massage.",
        "flow": "Sie wählen Ganzkörper oder Schwerpunkt (z. B. Rücken und Nacken). Mit 75 Minuten bleibt Zeit, auf Problemzonen besonders einzugehen.",
        "tip": "Die 75-Minuten-Variante lohnt sich, wenn Sie Ganzkörper und eine Problemzone kombinieren möchten.",
    },
    {
        "slug": "lymphdrainage", "ids": ["t4"], "name": "Lymphdrainage", "img": "lymphdrainage.jpg",
        "group": "Therapeutisch", "options": [("50 Min.", 120)],
        "reel": None,
        "lead": "Sanfte, rhythmische Bewegungen regen den Lymphfluss an – bei schweren Beinen, Schwellungen oder nach Reisen.",
        "short": ["Regt den Lymphfluss an", "Leichtere, weniger geschwollene Beine", "Wirkt tief beruhigend"],
        "benefits": [
            ("Entstauung", "Sanfte Pumpgriffe regen den Lymphfluss an und können Schwellungen reduzieren."),
            ("Leichte Beine", "Angenehm bei schweren, müden Beinen – etwa nach langen Flügen, Autofahrten oder Stehtagen."),
            ("Tiefe Ruhe", "Der langsame Rhythmus beruhigt das Nervensystem; viele Gäste dösen ein."),
            ("Sanft", "Sehr wenig Druck – geeignet auch für Menschen, die kräftige Massagen nicht mögen."),
        ],
        "for": "Bei schweren Beinen, Wassereinlagerungen, nach Reisen oder einfach zur tiefen Entspannung.",
        "flow": "Daniela arbeitet mit leichten, kreisenden Bewegungen ohne Öl, meist von Hals und Bauch zu den Beinen hin.",
        "tip": "Bei Herzschwäche, akuten Entzündungen oder Thrombose ist Lymphdrainage nicht geeignet – bitte im Fragebogen angeben.",
    },
    {
        "slug": "fussreflexzonen", "ids": ["t5"], "name": "Fussreflexzonenmassage", "img": "reflexzonen.jpg",
        "group": "Therapeutisch", "options": [("50 Min.", 130)],
        "reel": None,
        "lead": "Druckpunkte an den Füssen, die den ganzen Körper ansprechen. Tief entspannend, ganz ohne Ausziehen.",
        "short": ["Tiefe Entspannung über die Füsse", "Wärmt kalte Füsse", "Ganz ohne Ausziehen"],
        "benefits": [
            ("Ganzkörper-Entspannung", "Nach der Lehre der Reflexzonen spiegelt sich der Körper an den Füssen – gezielter Druck entspannt weit über die Füsse hinaus."),
            ("Warme Füsse", "Die Behandlung fördert die Durchblutung – angenehm bei kalten Füssen im Bergwinter."),
            ("Innere Balance", "Viele Gäste empfinden die Behandlung als ausgleichend und beruhigend."),
            ("Unkompliziert", "Sie bleiben bekleidet – ideal für alle, die sich bei einer Ganzkörpermassage nicht wohlfühlen."),
        ],
        "for": "Für Menschen, die gerne bekleidet bleiben, bei Unruhe und nach langen Tagen auf den Beinen.",
        "flow": "Nach einem warmen Einstieg behandelt Daniela die Reflexzonen beider Füsse mit gezieltem Druck – angepasst an Ihr Empfinden.",
        "tip": "Bei Schwangerschaft bitte vorab im Fragebogen angeben.",
    },
    {
        "slug": "kraeuterstempel", "ids": ["t6"], "name": "Flimser Alpenkräuter-Stempelmassage", "img": "kraeuterstempel.jpg",
        "group": "Alpines Ritual", "options": [("50 Min.", 150)],
        "reel": "C3keWHJqkUy",
        "lead": "Warme Leinenstempel, gefüllt mit Kräutern aus der Region, werden über den Körper geführt. Der Duft der Alpwiese, die Wärme tief im Muskel.",
        "short": ["Wärme tief im Muskel", "Kräuterduft beruhigt", "Ideal nach kalten Pistentagen"],
        "benefits": [
            ("Tiefe Wärme", "Die erwärmten Stempel geben Wärme langsam an die Muskulatur ab und lösen Spannung."),
            ("Duft der Alpen", "Die Kräuter aus der Region entfalten beim Erwärmen ihren Duft – Atmung und Gedanken kommen zur Ruhe."),
            ("Durchblutung", "Wärme und Druck fördern die Durchblutung und wärmen durch und durch."),
            ("Signature-Erlebnis", "Eine Behandlung, die es so nur in Flims gibt – auch ein besonderes Geschenk."),
        ],
        "for": "Nach dem Skitag, bei Kälte und für alle, die ein besonderes, wärmendes Ritual suchen.",
        "flow": "Die Kräuterstempel werden erwärmt und mit rhythmischem Tupfen und Streichen über den Körper geführt, verbunden mit Massagegriffen.",
        "tip": "Sagen Sie uns im Fragebogen, wenn Sie auf Kräuter oder Pflanzenöle allergisch reagieren.",
    },
    {
        "slug": "himalaya-salzstein", "ids": ["t7"], "name": "Himalaya-Salzsteinmassage", "img": "salzstein.jpg",
        "group": "Alpines Ritual", "options": [("75 Min.", 150)],
        "reel": "C3ue7X8KqtG",
        "lead": "Erwärmte Salzsteine gleiten über die Muskulatur und lösen tiefe Verspannung.",
        "short": ["Gleichmässige, tiefe Wärme", "Löst tiefe Verspannung", "Erdend und beruhigend"],
        "benefits": [
            ("Tiefenwärme", "Die warmen Salzsteine speichern Wärme lange und geben sie gleichmässig ab."),
            ("Lockere Muskulatur", "Wärme und die glatten Steine lösen auch tiefe Verspannungen sanft."),
            ("Erdung", "Das Gewicht und die Ruhe der Steine wirken erdend – ideal bei Stress und Unruhe."),
            ("Zarte Haut", "Die Steine gleiten mit Öl über die Haut und hinterlassen ein weiches Hautgefühl."),
        ],
        "for": "Für Wärmeliebende, bei Stress und kalten Muskeln.",
        "flow": "Die Salzsteine werden erwärmt und mit fliessenden Bewegungen über den Körper geführt, kombiniert mit klassischen Griffen.",
        "tip": "Bei Krampfadern oder empfindlicher Haut passt Daniela die Wärme an – bitte im Fragebogen angeben.",
    },
    {
        "slug": "kerzen-aromaoel", "ids": ["t8"], "name": "Kerzen-Aromaölmassage", "img": "kerzen-aromaoel.jpg",
        "group": "Alpines Ritual", "options": [("50 Min.", 140)],
        "reel": "C4FzY9Qqve5",
        "lead": "Geschmolzenes, warmes Kerzenöl mit ätherischen Düften pflegt Haut und Sinne.",
        "short": ["Pflegt trockene Winterhaut", "Duft entspannt die Sinne", "Sanfte, fliessende Griffe"],
        "benefits": [
            ("Intensive Pflege", "Das warme Kerzenöl zieht in die Haut ein – wohltuend bei trockener Winterhaut."),
            ("Aromatherapie", "Ätherische Düfte unterstützen Entspannung und Wohlbefinden."),
            ("Wohlige Wärme", "Das geschmolzene Öl ist angenehm warm, nie heiss."),
            ("Zum Verschenken", "Ein sinnliches Ritual – beliebt als Gutschein."),
        ],
        "for": "Für alle, die Entspannung mit Hautpflege verbinden möchten.",
        "flow": "Die Massagekerze wird entzündet, das geschmolzene Öl auf die Haut gegeben und mit sanften, fliessenden Griffen einmassiert.",
        "tip": "Bitte im Fragebogen angeben, wenn Sie auf Duftstoffe oder Öle allergisch reagieren.",
    },
]

COMING_SOON = {
    "name": "Lomi Lomi Nui",
    "de": "Hawaiianische Tempelmassage mit langen, fliessenden Unterarmgriffen – bald bei Die Apfel.",
    "badge": "Demnächst · Coming soon",
}

REELS_HOME = ["C30ehrhKx6V", "C3keWHJqkUy", "C3ue7X8KqtG", "C4FzY9Qqve5"]
INSTAGRAM = "https://www.instagram.com/dieapfel/"
