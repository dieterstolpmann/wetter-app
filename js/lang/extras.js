// Texte des Moduls "extras": je Sprache ein Block, Schlüssel beginnen mit "extras.".
// Die Info-Texte (…info…) enthalten HTML; der deutsche Wortlaut samt Einrückung bleibt wie früher im Code.
export default {
  de: {
    // Regen in den nächsten Stunden
    'extras.regenNah.titel': 'Regen in den nächsten Stunden',
    'extras.regenNah.regen': 'Regen',
    'extras.regenNah.schnee': 'Schnee',
    'extras.regenNah.leicht': 'leicht',
    'extras.regenNah.maessig': 'mäßig',
    'extras.regenNah.stark': 'stark',
    'extras.regenNah.haelt': '{wort} ({staerke}) – hält die nächsten Stunden an',
    'extras.regenNah.endet': '{wort} ({staerke}) – endet in ca. {n} Min.',
    'extras.regenNah.beginnt': '{wort} ({staerke}) beginnt in ca. {n} Min.',
    'extras.regenNah.trocken': '☂️ Kein Niederschlag in den nächsten {n} Std.',
    'extras.regenNah.jetzt': 'Jetzt',
    'extras.regenNah.plusStd': '+{n} Std.',
    'extras.regenNah.info': `
      <p>Vorhersage für die nächsten Stunden in 15-Minuten-Schritten. Jeder Balken steht für eine Viertelstunde: je höher, desto stärker.</p>
      <p><b>Leicht</b> heißt weniger als 0,5 mm in 15 Minuten, <b>mäßig</b> bis 1,5 mm, <b>stark</b> mehr. Ob „Regen“ oder „Schnee“ dasteht, richtet sich nach der Meldung des Wetterdienstes, wie in der Kachel darunter.</p>
      <p>Einzelne Schauer lassen sich kaum auf die Minute genau vorhersagen. Was gerade wirklich fällt, zeigt das Radar in der Leiste unten.</p>
      <p>Ist es trocken, steht hier nur eine schmale Zeile. Ein- und ausschalten im Menü unter „Regen in den nächsten Stunden“.</p>`,

    // Schnee und Nullgradgrenze
    'extras.schnee.aria': 'Schnee',
    'extras.schnee.titel': 'Schnee und Frost',
    'extras.schnee.heute': 'Heute',
    'extras.schnee.morgen': 'Morgen',
    'extras.schnee.neuschnee': 'Neuschnee (7 Tage)',
    'extras.schnee.keiner': 'keiner erwartet',
    'extras.schnee.hoehe': 'Schneehöhe jetzt',
    'extras.schnee.nullgrad': 'Nullgradgrenze',
    'extras.schnee.info': `
      <p>Diese Kachel erscheint nur, wenn Schnee fällt oder liegt oder der Frost nahe am Ort ist.</p>
      <p><b>Neuschnee:</b> erwartete Schneemenge der nächsten 7 Tage, Tag für Tag.</p>
      <p><b>Schneehöhe:</b> wie viel Schnee jetzt liegt. Das ist ein berechneter Wert, kein gemessener. Vor Ort kann es anders aussehen.</p>
      <p><b>Nullgradgrenze:</b> Oberhalb dieser Höhe liegt die Lufttemperatur unter 0 °C. In klaren Nächten kann es am Boden trotzdem frieren.</p>
      <p>Wie nah die Nullgradgrenze am Ort sein muss, damit die Kachel erscheint, stellst du im Menü ein. „Auto“ richtet sich nach den Bergen ringsum.</p>`,

    // Luftqualität
    'extras.luft.eaqi.sehrGut': 'sehr gut',
    'extras.luft.eaqi.gut': 'gut',
    'extras.luft.eaqi.maessig': 'mäßig',
    'extras.luft.eaqi.schlecht': 'schlecht',
    'extras.luft.eaqi.sehrSchlecht': 'sehr schlecht',
    'extras.luft.eaqi.extremSchlecht': 'extrem schlecht',
    'extras.luft.qualitaet': 'Luftqualität: {stufe}',
    'extras.luft.index': 'Index {n}',
    'extras.luft.pm25': 'Feinstaub PM2,5',
    'extras.luft.pm10': 'Feinstaub PM10',
    'extras.luft.ozon': 'Ozon',
    'extras.luft.no2': 'Stickstoffdioxid',
    'extras.luft.aria': 'Luft und Pollen',
    'extras.luft.titelBeide': 'Luft und Pollen',
    'extras.luft.titelLuft': 'Luft',
    'extras.luft.titelPollen': 'Pollen',
    'extras.luft.infoLuft': `<p><b>Luftqualität</b> nach dem Europäischen Luftqualitätsindex: bis 20 sehr gut, bis 40 gut, bis 60 mäßig, bis 80 schlecht, bis 100 sehr schlecht, darüber extrem schlecht. Maßgeblich ist der schlechteste Einzelwert.</p>
      <p><b>Feinstaub PM2,5 und PM10:</b> winzige Teilchen, kleiner als 2,5 bzw. 10 tausendstel Millimeter, etwa aus Verkehr, Heizungen und Holzöfen. <b>Ozon:</b> entsteht bei Sonne und Wärme, im Sommer nachmittags am höchsten. <b>Stickstoffdioxid:</b> vor allem aus Autoabgasen.</p>
      <p>Die Werte sind in Mikrogramm je Kubikmeter Luft angegeben. Sie sind berechnet, nicht vor Ort gemessen.</p>`,
    'extras.luft.infoPollen': '<p><b>Pollen:</b> höchster Wert der nächsten 24 Stunden für Birke, Gräser, Erle, Beifuß und Ambrosia. Gezeigt werden nur Pflanzen, die gerade blühen. Grobe Einstufung nach Pollenkörnern je Kubikmeter Luft: gering unter 10, mäßig bis 50, hoch bis 200, sehr hoch darüber. Pollendaten gibt es nur für Europa.</p>',
    'extras.luft.infoMenue': '<p>Luft und Pollen lassen sich im Menü einzeln ein- und ausschalten.</p>',

    // Pollen
    'extras.pollen.birke': 'Birke',
    'extras.pollen.gras': 'Gräser',
    'extras.pollen.erle': 'Erle',
    'extras.pollen.beifuss': 'Beifuß',
    'extras.pollen.ambrosia': 'Ambrosia',
    'extras.pollen.stufe0': 'keine',
    'extras.pollen.stufe1': 'gering',
    'extras.pollen.stufe2': 'mäßig',
    'extras.pollen.stufe3': 'hoch',
    'extras.pollen.stufe4': 'sehr hoch',
    'extras.pollen.keineDaten': 'Für diesen Ort gibt es keine Pollendaten (nur in Europa verfügbar).',
    'extras.pollen.kaum': 'Zurzeit kaum Pollen in der Luft.',
    'extras.pollen.ueberschrift': 'Pollen (nächste 24 Std.)',
    'extras.pollen.hoechster': 'Höchster Wert der nächsten 24 Stunden',

    // Modellvergleich
    'extras.modelle.titel': 'Modellvergleich',
    'extras.modelle.icon': 'ICON (DWD)',
    'extras.modelle.ecmwf': 'ECMWF (Europa)',
    'extras.modelle.gfs': 'GFS (USA)',
    'extras.modelle.tief': 'Tief',
    'extras.modelle.hoch': 'Hoch',
    'extras.modelle.regen': 'Regen',
    'extras.modelle.einig': 'Die Modelle sind sich einig.',
    'extras.modelle.etwas': 'Die Modelle weichen etwas voneinander ab.',
    'extras.modelle.uneinig': 'Die Modelle sind uneinig: Die Vorhersage ist unsicher.',
    'extras.modelle.regenUnterschied': 'Bei der Niederschlagsmenge gibt es große Unterschiede.',
    'extras.modelle.spanne': 'Spanne der Höchstwerte: {n}°.',
    'extras.modelle.info': `
      <p>Drei große Wettermodelle berechnen das Wetter unabhängig voneinander: ICON vom Deutschen Wetterdienst, ECMWF vom Europäischen Zentrum für Wettervorhersage und GFS vom amerikanischen Wetterdienst.</p>
      <p>Liegen ihre Werte nah beieinander, ist die Vorhersage recht sicher. Weichen sie stark voneinander ab, kann es auch ganz anders kommen.</p>
      <p>Die übrigen Werte der App stammen aus einer automatischen Auswahl des besten Modells für den Ort.</p>`,
  },
  en: {
    // Rain in the next hours
    'extras.regenNah.titel': 'Rain in the next hours',
    'extras.regenNah.regen': 'Rain',
    'extras.regenNah.schnee': 'Snow',
    'extras.regenNah.leicht': 'light',
    'extras.regenNah.maessig': 'moderate',
    'extras.regenNah.stark': 'heavy',
    'extras.regenNah.haelt': '{wort} ({staerke}) – continuing for the next hours',
    'extras.regenNah.endet': '{wort} ({staerke}) – ends in approx. {n} min',
    'extras.regenNah.beginnt': '{wort} ({staerke}) starts in approx. {n} min',
    'extras.regenNah.trocken': '☂️ No precipitation in the next {n} h',
    'extras.regenNah.jetzt': 'Now',
    'extras.regenNah.plusStd': '+{n} h',
    'extras.regenNah.info': `
      <p>Forecast for the next hours in 15-minute steps. Each bar stands for a quarter of an hour: the taller, the heavier.</p>
      <p><b>Light</b> means less than 0.5 mm in 15 minutes, <b>moderate</b> up to 1.5 mm, <b>heavy</b> more. Whether it says “Rain” or “Snow” depends on the weather service’s report, as in the tile below.</p>
      <p>Individual showers can hardly be predicted to the minute. The radar in the bar at the bottom shows what is really falling right now.</p>
      <p>If it is dry, only a slim line is shown here. Switch it on or off in the menu under “Rain in the next hours”.</p>`,

    // Snow and freezing level
    'extras.schnee.aria': 'Snow',
    'extras.schnee.titel': 'Snow and frost',
    'extras.schnee.heute': 'Today',
    'extras.schnee.morgen': 'Tomorrow',
    'extras.schnee.neuschnee': 'New snow (7 days)',
    'extras.schnee.keiner': 'none expected',
    'extras.schnee.hoehe': 'Snow depth now',
    'extras.schnee.nullgrad': 'Freezing level',
    'extras.schnee.info': `
      <p>This tile only appears when snow is falling or lying, or when frost is close to the place.</p>
      <p><b>New snow:</b> expected amount of snow for the next 7 days, day by day.</p>
      <p><b>Snow depth:</b> how much snow is lying now. This is a calculated value, not a measured one. It may look different on site.</p>
      <p><b>Freezing level:</b> above this height the air temperature is below 0 °C. On clear nights the ground can still freeze.</p>
      <p>How close the freezing level has to be to the place for the tile to appear is set in the menu. “Auto” is based on the mountains around.</p>`,

    // Air quality
    'extras.luft.eaqi.sehrGut': 'good',
    'extras.luft.eaqi.gut': 'fair',
    'extras.luft.eaqi.maessig': 'moderate',
    'extras.luft.eaqi.schlecht': 'poor',
    'extras.luft.eaqi.sehrSchlecht': 'very poor',
    'extras.luft.eaqi.extremSchlecht': 'extremely poor',
    'extras.luft.qualitaet': 'Air quality: {stufe}',
    'extras.luft.index': 'Index {n}',
    'extras.luft.pm25': 'Fine dust PM2.5',
    'extras.luft.pm10': 'Fine dust PM10',
    'extras.luft.ozon': 'Ozone',
    'extras.luft.no2': 'Nitrogen dioxide',
    'extras.luft.aria': 'Air and pollen',
    'extras.luft.titelBeide': 'Air and pollen',
    'extras.luft.titelLuft': 'Air',
    'extras.luft.titelPollen': 'Pollen',
    'extras.luft.infoLuft': `<p><b>Air quality</b> according to the European Air Quality Index: up to 20 good, up to 40 fair, up to 60 moderate, up to 80 poor, up to 100 very poor, above that extremely poor. The worst single value decides.</p>
      <p><b>Fine dust PM2.5 and PM10:</b> tiny particles, smaller than 2.5 or 10 thousandths of a millimetre, e.g. from traffic, heating and wood stoves. <b>Ozone:</b> forms in sun and warmth, highest on summer afternoons. <b>Nitrogen dioxide:</b> mainly from car exhaust.</p>
      <p>The values are given in micrograms per cubic metre of air. They are calculated, not measured on site.</p>`,
    'extras.luft.infoPollen': '<p><b>Pollen:</b> highest value of the next 24 hours for birch, grass, alder, mugwort and ragweed. Only plants that are currently in bloom are shown. Rough rating by pollen grains per cubic metre of air: low below 10, moderate up to 50, high up to 200, very high above that. Pollen data is only available for Europe.</p>',
    'extras.luft.infoMenue': '<p>Air and pollen can be switched on and off separately in the menu.</p>',

    // Pollen
    'extras.pollen.birke': 'Birch',
    'extras.pollen.gras': 'Grass',
    'extras.pollen.erle': 'Alder',
    'extras.pollen.beifuss': 'Mugwort',
    'extras.pollen.ambrosia': 'Ragweed',
    'extras.pollen.stufe0': 'none',
    'extras.pollen.stufe1': 'low',
    'extras.pollen.stufe2': 'moderate',
    'extras.pollen.stufe3': 'high',
    'extras.pollen.stufe4': 'very high',
    'extras.pollen.keineDaten': 'No pollen data for this place (only available in Europe).',
    'extras.pollen.kaum': 'Hardly any pollen in the air at the moment.',
    'extras.pollen.ueberschrift': 'Pollen (next 24 h)',
    'extras.pollen.hoechster': 'Highest value of the next 24 hours',

    // Model comparison
    'extras.modelle.titel': 'Model comparison',
    'extras.modelle.icon': 'ICON (DWD)',
    'extras.modelle.ecmwf': 'ECMWF (Europe)',
    'extras.modelle.gfs': 'GFS (USA)',
    'extras.modelle.tief': 'Low',
    'extras.modelle.hoch': 'High',
    'extras.modelle.regen': 'Rain',
    'extras.modelle.einig': 'The models agree.',
    'extras.modelle.etwas': 'The models differ slightly.',
    'extras.modelle.uneinig': 'The models disagree: the forecast is uncertain.',
    'extras.modelle.regenUnterschied': 'There are large differences in the amount of precipitation.',
    'extras.modelle.spanne': 'Range of the highs: {n}°.',
    'extras.modelle.info': `
      <p>Three major weather models calculate the weather independently of one another: ICON from the German Weather Service, ECMWF from the European Centre for Medium-Range Weather Forecasts and GFS from the US weather service.</p>
      <p>If their values are close together, the forecast is fairly reliable. If they differ widely, it may turn out quite differently.</p>
      <p>The other values in the app come from an automatic choice of the best model for the place.</p>`,
  },
};
