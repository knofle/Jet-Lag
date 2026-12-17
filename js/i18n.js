// Norwegian mode. The app is written in English; when Norsk is chosen in Setup this file
// swaps the English text on screen for Norwegian (whole text pieces, plus patterns for
// sentences with names or numbers in them). Place names and the HS? code line are never changed.
window.I18N = (() => {
  let lang = 'en';
  try { lang = localStorage.getItem('hs_lang') || 'en'; } catch (e) { /* storage blocked: stay English */ }
  const on = lang === 'no';

  // ---------- Words and short phrases ----------
  const W = {
    // roles, tabs, phases
    'Seeker': 'Søker', 'Hider': 'Gjemmer', 'Seekers': 'Søkerne',
    'Ask': 'Spør', 'Questions': 'Spørsmål', 'Timers': 'Tidtakere', 'Setup': 'Oppsett', 'Answer': 'Svar', 'Cards': 'Kort',
    'Hiding': 'Gjemmer', 'Seeking': 'Leter', 'Found': 'Funnet',
    'Hiding ends in': 'Gjemmetiden slutter om', 'Seeking for': 'Har lett i', 'time up': 'tiden er ute',
    // question types and answers
    'Matching': 'Samsvar', 'Measuring': 'Måling', 'Radar': 'Radar', 'Thermometer': 'Termometer', 'Tentacles': 'Tentakler', 'Photo': 'Foto',
    'Same': 'Samme', 'Different': 'Forskjellig', 'Closer': 'Nærmere', 'Further': 'Lenger unna',
    'Hit (inside)': 'Treff (innenfor)', 'Miss (outside)': 'Bom (utenfor)', 'Hotter': 'Varmere', 'Colder': 'Kaldere',
    'Photo sent': 'Bilde sendt', 'Out of range': 'Utenfor rekkevidde', 'Not answered': 'Ikke besvart', 'Not answered yet': 'Ikke besvart ennå',
    'Is your nearest ___ the same as mine?': 'Er din nærmeste ___ den samme som min?',
    'Compared to me, are you closer to or further from your nearest ___?': 'Sammenlignet med meg, er du nærmere eller lenger unna din nærmeste ___?',
    'Are you within ___ of me?': 'Er du innenfor ___ fra meg?',
    'We moved from A to B. Are we hotter or colder?': 'Vi flyttet oss fra A til B. Er vi varmere eller kaldere?',
    'Of all ___ within range of me, which are you closest to?': 'Av alle ___ innenfor rekkevidde av meg, hvilken er du nærmest?',
    'Send us a photo of ___.': 'Send oss et bilde av ___.',
    // sizes
    'Small': 'Liten', 'Medium': 'Middels', 'Large': 'Stor',
    // categories
    'Museum': 'Museum', 'Park': 'Park', 'Library': 'Bibliotek', 'Hospital': 'Sykehus', 'Cinema': 'Kino', 'Golf course': 'Golfbane',
    'Embassy or consulate': 'Ambassade eller konsulat', 'Hilltop': 'Fjelltopp', 'Zoo or aquarium': 'Dyrepark eller akvarium',
    'Bydel (district)': 'Bydel', 'Coastline': 'Kystlinje', 'T-bane station': 'T-banestasjon', 'Trikk stop': 'Trikkestopp',
    'Train station': 'Togstasjon', 'Bus stop': 'Bussholdeplass',
    // ask form
    'Seeker position': 'Søkerposisjon', 'Seekers position': 'Søkernes posisjon', 'Seeker start (A)': 'Søkerstart (A)', 'Seekers start (A)': 'Søkernes start (A)',
    'Seeker end (B)': 'Søkerslutt (B)', 'Seekers end (B)': 'Søkernes slutt (B)', 'Your position': 'Din posisjon',
    'Live GPS': 'Live GPS', 'My GPS': 'Min GPS', 'Tap map': 'Trykk i kartet', 'Station...': 'Stasjon...', 'not set': 'ikke satt',
    'Waiting for GPS...': 'Venter på GPS...', 'Minimum travel': 'Minste forflytning', 'Radius': 'Radius', 'Custom': 'Egendefinert',
    'Custom (km)': 'Egendefinert (km)', 'Category': 'Kategori', 'Photo of': 'Bilde av',
    'e.g. the tallest building you can see': 'f.eks. den høyeste bygningen du ser',
    'Outside Oslo': 'Utenfor Oslo', 'No places in this category': 'Ingen steder i denne kategorien',
    'Paste from clipboard': 'Lim inn fra utklippstavlen', 'Or paste the whole message here': 'Eller lim inn hele meldingen her', 'Open': 'Åpne',
    'Send it to the hider:': 'Send det til gjemmeren:', 'Send to hider': 'Send til gjemmeren',
    'Asked out loud or by text instead?': 'Spurte dere muntlig eller på melding i stedet?', 'Tap what the hider answered:': 'Trykk på det gjemmeren svarte:',
    'Ask another question': 'Still et nytt spørsmål', 'Delete': 'Slett', 'Ask this question': 'Still dette spørsmålet',
    'Answers': 'Svar', 'Tap a question to see it and its answer on the map.': 'Trykk på et spørsmål for å se det og svaret i kartet.',
    'Nothing asked yet.': 'Ingen spørsmål ennå.', 'Waiting for the hider...': 'Venter på gjemmeren...', 'Send again': 'Send igjen', 'Clear answer': 'Fjern svar',
    // questions list
    'Area left': 'Område igjen', 'Stations left': 'Stasjoner igjen', 'Show': 'Vis', 'Possible stations': 'Mulige stasjoner',
    'No questions yet. Use Ask.': 'Ingen spørsmål ennå. Bruk Spør.', 'Show on map': 'Vis i kartet', 'Hide on map': 'Skjul i kartet',
    // hider answer
    'Done': 'Ferdig', 'Choose below': 'Velg nedenfor', '(changed by you)': '(endret av deg)',
    'Waiting for your GPS. You can also set your position with Tap map or Station.': 'Venter på GPS-en din. Du kan også sette posisjonen med Trykk i kartet eller Stasjon.',
    'Change the answer (for example after a Veto or Randomize card):': 'Endre svaret (for eksempel etter et Veto- eller Tilfeldig-kort):',
    'Send answer to seekers': 'Send svar til søkerne', 'Discard question': 'Forkast spørsmålet',
    'Enter the question the seekers asked.': 'Skriv inn spørsmålet søkerne stilte.', 'Work out the answer': 'Regn ut svaret', 'Cancel': 'Avbryt',
    'When the seekers send a question in your chat, copy the whole message and paste it here. The answer is worked out from your GPS.':
      'Når søkerne sender et spørsmål i chatten, kopier hele meldingen og lim den inn her. Svaret regnes ut fra GPS-en din.',
    'Enter a question by hand': 'Skriv inn et spørsmål manuelt', 'Answered': 'Besvart',
    'Nothing of that kind in range.': 'Ingen slike innenfor rekkevidde.',
    'Take the photo, send it in your chat, then press Photo sent.': 'Ta bildet, send det i chatten, og trykk så Bilde sendt.',
    // timers
    'Round': 'Runde', 'Hiding period (minutes)': 'Gjemmetid (minutter)', 'Start hiding period': 'Start gjemmetiden', 'Hider found!': 'Gjemmeren er funnet!',
    'Undo found': 'Angre funnet', 'Reset round timer': 'Nullstill rundetimeren',
    'Timers run on each phone separately. Start them on all phones, or share the game link after starting.':
      'Tidtakerne går på hver telefon for seg. Start dem på alle telefonene, eller del spillenken etter start.',
    'Other timers': 'Andre tidtakere', 'For curses, rests, anything.': 'For forbannelser, pauser, hva som helst.',
    'Remove': 'Fjern', 'Add': 'Legg til', 'Label': 'Navn', 'Waiting for answers': 'Venter på svar',
    'Hiding period over: seekers go!': 'Gjemmetiden er over: søkerne kan starte!',
    // setup
    'This phone': 'Denne telefonen', 'Appearance': 'Utseende', 'Auto (follow the phone)': 'Auto (følg telefonen)', 'Light': 'Lys', 'Dark': 'Mørk',
    'Language': 'Språk', 'Game': 'Spill', 'Map mode': 'Kartmodus',
    'Digital map: the app shades the map for the seekers': 'Digitalt kart: appen skraverer kartet for søkerne',
    'Physical map: paper maps, the app only relays answers': 'Fysisk kart: papirkart, appen formidler bare svar',
    'Show drawing help with each answer': 'Vis tegnehjelp med hvert svar', 'Game size': 'Spillstørrelse',
    'Default hiding zone radius (m)': 'Standard radius for gjemmesoner (m)', 'Stations that count as hiding zones': 'Stasjoner som teller som gjemmesoner',
    'Radius per type in metres. Leave it empty to use the default.': 'Radius per type i meter. La feltet stå tomt for å bruke standarden.',
    'Places': 'Steder',
    'Museums, parks, stations and the rest, loaded from OpenStreetMap. Everyone needs the same list, so share the game link after changing it.':
      'Museer, parker, stasjoner og resten, hentet fra OpenStreetMap. Alle trenger samme liste, så del spillenken etter endringer.',
    'Edit places': 'Rediger steder', 'Share': 'Del', 'Share game': 'Del spillet', 'Share game link': 'Del spillenken',
    'Paste a game link here': 'Lim inn en spillenke her', 'Load pasted game': 'Last inn innlimt spill',
    "Sharing sends the game settings, places, questions and timers. Loading replaces the game on this phone. The hider's cards are never shared.":
      'Deling sender spillinnstillinger, steder, spørsmål og tidtakere. Innlasting erstatter spillet på denne telefonen. Gjemmerens kort deles aldri.',
    'An API key is set.': 'En API-nøkkel er lagt inn.', 'No API key set: the map runs in limited development mode.': 'Ingen API-nøkkel: kartet kjører i begrenset utviklermodus.',
    'Paste Google Maps API key': 'Lim inn Google Maps API-nøkkel', 'Save key and reload': 'Lagre nøkkel og last inn på nytt', 'Remove saved key': 'Fjern lagret nøkkel',
    'Reset': 'Nullstill', 'New game (keeps settings and places)': 'Nytt spill (beholder innstillinger og steder)',
    // places popout
    'Close': 'Lukk', 'Untick places you do not want to count, or add your own.': 'Fjern haken for steder som ikke skal telle, eller legg til egne.',
    'Filter by name': 'Filtrer på navn', 'Add by tapping map': 'Legg til ved å trykke i kartet', 'Reset category': 'Nullstill kategori',
    '(yours)': '(din)', 'None.': 'Ingen.',
    // layers, map, bars
    'Stations': 'Stasjoner', 'None turned on in Setup.': 'Ingen er slått på i Oppsett.', 'Hiding zones': 'Gjemmesoner',
    'Remaining area': 'Gjenværende område', 'Show remaining area': 'Vis gjenværende område', 'Light shading, bold outline': 'Lett skravering, tydelig omriss',
    'Center on me': 'Sentrer på meg', 'Layers': 'Kartlag', 'Back': 'Tilbake', 'Tap the map': 'Trykk i kartet', 'Answer:': 'Svar:',
    'Green: the hider is somewhere in here': 'Grønt: gjemmeren er et sted her inne', 'Red: ruled out, the hider is not here': 'Rødt: utelukket, gjemmeren er ikke her',
    'Start': 'Start', 'End': 'Slutt', 'Your position (set by hand)': 'Din posisjon (satt manuelt)',
    'Who is using this phone?': 'Hvem bruker denne telefonen?', 'You can change this later under Setup.': 'Du kan endre dette senere under Oppsett.',
    'Calculating...': 'Regner...',
    // toasts and map messages
    'No area left: check your answers': 'Ikke noe område igjen: sjekk svarene',
    'Waiting for GPS fix, try again in a moment': 'Venter på GPS-posisjon, prøv igjen om litt', 'Answer cleared': 'Svaret er fjernet',
    'Paste the message into the box instead': 'Lim heller inn meldingen i feltet',
    'No question or answer found on the clipboard': 'Fant ikke noe spørsmål eller svar på utklippstavlen',
    'No question or answer found in that text': 'Fant ikke noe spørsmål eller svar i den teksten', 'That is not a game link': 'Det er ikke en spillenke',
    'Link copied: paste it in your chat': 'Lenken er kopiert: lim den inn i chatten', 'Copied: paste it in your chat': 'Kopiert: lim det inn i chatten',
    'That is an answer for the seekers': 'Det er et svar til søkerne', 'Could not read the answer in that message': 'Klarte ikke å lese svaret i den meldingen',
    'That link is broken or cut off': 'Lenken er ødelagt eller avkuttet', 'Game loaded': 'Spillet er lastet inn',
    'That is an answer link for the seekers': 'Det er en svarlenke til søkerne', 'The map has been updated.': 'Kartet er oppdatert.',
    'Google Maps refused the API key. Check it under Setup.': 'Google Maps godtok ikke API-nøkkelen. Sjekk den under Oppsett.',
    'No Google Maps API key yet: add one under Setup.': 'Ingen Google Maps API-nøkkel ennå: legg inn en under Oppsett.',
    'Could not load Google Maps': 'Klarte ikke å laste Google Maps',
    'Question for the hider': 'Spørsmål til gjemmeren', 'Answer from the hider': 'Svar fra gjemmeren',
    'Hide and Seek game': 'Hide and Seek-spill', 'Our Hide and Seek game:': 'Vårt Hide and Seek-spill:',
    // confirm and prompt
    'Discard this question without answering?': 'Forkaste dette spørsmålet uten å svare?', 'Reset the round timer?': 'Nullstille rundetimeren?',
    'Start a new game? Questions and timers are cleared on this phone.': 'Starte et nytt spill? Spørsmål og tidtakere slettes på denne telefonen.',
    'Copy this:': 'Kopier dette:',
    'This is a question for the hider. Switch this phone to hider?': 'Dette er et spørsmål til gjemmeren. Bytte denne telefonen til gjemmer?',
    'Load the shared game? It replaces the game on this phone.': 'Laste inn det delte spillet? Det erstatter spillet på denne telefonen.',
    // cards
    'Time bonus': 'Tidsbonus', 'Powerup': 'Powerup', 'Curse': 'Forbannelse', 'Free': 'Gratis', 'Discard 1 card': 'Kast 1 kort', 'Discard 2 cards': 'Kast 2 kort',
    'Drawn cards': 'Trukne kort', 'Keep selected': 'Behold valgte', 'Hand': 'Hånd', 'Deck': 'Kortstokk',
    'Draw for an answered question': 'Trekk for et besvart spørsmål', 'Draw 1 card': 'Trekk 1 kort', 'Your hand': 'Hånden din', 'No cards yet.': 'Ingen kort ennå.',
    'Play': 'Spill', 'Discard': 'Kast', 'Edit cards': 'Rediger kort', 'Reset deck (new shuffle)': 'Nullstill kortstokken (ny stokking)',
    'Changes apply when you press Save and reset.': 'Endringene gjelder når du trykker Lagre og nullstill.', 'Hand limit': 'Maks kort på hånden',
    'Powerups': 'Powerups', 'Copies': 'Antall', 'Add powerup': 'Legg til powerup', 'Curses': 'Forbannelser', 'Casting cost': 'Kostnad',
    'Add curse': 'Legg til forbannelse', 'Save and reset deck': 'Lagre og nullstill kortstokken', 'Restore default cards': 'Gjenopprett standardkort',
    'The deck is empty': 'Kortstokken er tom', 'Curse cast. Add a timer under Timers if it needs one.': 'Forbannelsen er kastet. Legg til en tidtaker under Tidtakere om den trenger en.',
    'Deck saved': 'Kortstokken er lagret',
    'Shuffle a fresh deck? Your hand and discards are cleared.': 'Stokke en ny kortstokk? Hånden og kastede kort slettes.',
    'Save cards and shuffle a fresh deck? Your hand is cleared.': 'Lagre kortene og stokke en ny kortstokk? Hånden slettes.',
    'Replace all card texts with the defaults?': 'Erstatte alle korttekster med standardtekstene?',
    'Veto': 'Veto', 'Randomize': 'Tilfeldig', 'Discard 1, draw 2': 'Kast 1, trekk 2', 'Discard 2, draw 3': 'Kast 2, trekk 3',
    'Bigger hand': 'Større hånd', 'Duplicate': 'Dupliser', 'Relocate': 'Flytt',
    'Refuse to answer the question you just got. You draw nothing for it.': 'Nekt å svare på spørsmålet du nettopp fikk. Du trekker ingenting for det.',
    'Swap the question you just got for a random one of the same type, and answer that instead.': 'Bytt spørsmålet du nettopp fikk med et tilfeldig av samme type, og svar på det i stedet.',
    'Discard one card from your hand, then draw two.': 'Kast ett kort fra hånden, og trekk så to.',
    'Discard two cards from your hand, then draw three.': 'Kast to kort fra hånden, og trekk så tre.',
    'Your hand limit goes up by one for the rest of the round.': 'Du kan ha ett kort mer på hånden resten av runden.',
    'Play this as a copy of any other card in your hand.': 'Spill dette som en kopi av et hvilket som helst annet kort på hånden.',
    'Pick a new hiding zone and travel there. Seekers must stop and wait until you are settled.': 'Velg en ny gjemmesone og reis dit. Søkerne må stoppe og vente til du er på plass.',
    'Curse of the Wrong Platform': 'Forbannelse: Feil perrong', 'Seekers must ride one stop in the wrong direction before continuing.': 'Søkerne må kjøre ett stopp i feil retning før de fortsetter.',
    'Curse of the Brown Cheese': 'Forbannelse: Brunost', 'Seekers must buy and eat something with brunost before asking another question.': 'Søkerne må kjøpe og spise noe med brunost før de stiller et nytt spørsmål.',
    'Curse of the Silent Carriage': 'Forbannelse: Stille vogn', 'Seekers may not speak to each other for 10 minutes. Writing notes is fine.': 'Søkerne kan ikke snakke med hverandre i 10 minutter. Lapper er lov.',
    'Curse of the Fjord Postcard': 'Forbannelse: Fjordpostkort', 'Before their next question, seekers must send you a photo with the fjord visible in it.': 'Før neste spørsmål må søkerne sende deg et bilde der fjorden synes.',
    'Curse of the Paper Map': 'Forbannelse: Papirkart', 'Seekers may not look at any map on their phones for 10 minutes.': 'Søkerne kan ikke se på noe kart på telefonene sine i 10 minutter.',
    'Curse of the Stairwell': 'Forbannelse: Trappeoppgangen', 'For 30 minutes, seekers must use stairs at every station. No escalators or lifts.': 'I 30 minutter må søkerne bruke trapper på hver stasjon. Ingen rulletrapper eller heiser.',
    'Curse of the Dice Toll': 'Forbannelse: Terningbommen', 'Seekers roll a die and must stand still for twice that many minutes.': 'Søkerne kaster en terning og må stå stille i dobbelt så mange minutter.',
    'Curse of the Statue Pose': 'Forbannelse: Statueposen', 'Seekers must send a selfie copying the pose of a public statue before their next question.': 'Søkerne må sende en selfie der de kopierer posituren til en offentlig statue før neste spørsmål.',
    'Curse of the Short Hop': 'Forbannelse: Korte hopp', 'For 20 minutes, seekers may ride at most two stops before getting off and waiting for the next departure.': 'I 20 minutter kan søkerne kjøre høyst to stopp før de må gå av og vente på neste avgang.',
    'Curse of the Couplet': 'Forbannelse: Rimet', 'Seekers must ask their next question as a rhyming couplet. If it does not rhyme, you may ignore it.': 'Søkerne må stille neste spørsmål som et rimpar. Hvis det ikke rimer, kan du ignorere det.',
    'Curse of the Red Things': 'Forbannelse: Røde ting', 'Seekers must photograph five different red objects before their next question.': 'Søkerne må ta bilde av fem forskjellige røde ting før neste spørsmål.',
    'Curse of the New Station': 'Forbannelse: Ny stasjon', 'Seekers must reach a station they have not visited yet within 15 minutes, or wait 10 minutes.': 'Søkerne må nå en stasjon de ikke har besøkt ennå innen 15 minutter, ellers må de vente i 10 minutter.',
  };

  // Category words as they appear inside sentences (lower case), singular and plural.
  const CAT = {
    'museum': 'museum', 'park': 'park', 'library': 'bibliotek', 'hospital': 'sykehus', 'cinema': 'kino', 'golf course': 'golfbane',
    'embassy or consulate': 'ambassade eller konsulat', 'hilltop': 'fjelltopp', 'zoo or aquarium': 'dyrepark eller akvarium',
    'bydel (district)': 'bydel', 'coastline': 'kystlinje', 't-bane station': 'T-banestasjon', 'trikk stop': 'trikkestopp',
    'train station': 'togstasjon', 'bus stop': 'bussholdeplass',
    'museums': 'museer', 'parks': 'parker', 'libraries': 'biblioteker', 'hospitals': 'sykehus', 'cinemas': 'kinoer', 'golf courses': 'golfbaner',
    'embassies or consulates': 'ambassader eller konsulater', 'hilltops': 'fjelltopper', 'zoos or aquariums': 'dyreparker eller akvarier',
    'bydeler': 'bydeler', 'coast': 'kyst', 't-bane stations': 'T-banestasjoner', 'trikk stops': 'trikkestopp', 'train stations': 'togstasjoner', 'bus stops': 'bussholdeplasser',
  };
  const SZ = { small: 'liten', medium: 'middels', large: 'stor' };
  // Neuter words take ditt/det/noe annet; plural forms for counts.
  const NEUT = new Set(['museum', 'bibliotek', 'sykehus', 'trikkestopp']);
  const PL = { museum: 'museer', park: 'parker', bibliotek: 'biblioteker', sykehus: 'sykehus', kino: 'kinoer', golfbane: 'golfbaner', 'ambassade eller konsulat': 'ambassader eller konsulater',
    fjelltopp: 'fjelltopper', 'dyrepark eller akvarium': 'dyreparker eller akvarier', 'T-banestasjon': 'T-banestasjoner', trikkestopp: 'trikkestopp', togstasjon: 'togstasjoner', bussholdeplass: 'bussholdeplasser', bydel: 'bydeler' };
  const pl = w => PL[w] || w;
  const c = s => CAT[s.toLowerCase()] || T(s);
  const ved = s => s.replace(/\bnear /g, 'ved ').replace(/^at /, 'ved ').replace(/outside Oslo/g, 'utenfor Oslo').replace(/\bnone\b/g, 'ingen');
  const label = s => ({ 'seeker position': 'søkerposisjonen', 'seekers position': 'søkernes posisjon', 'seeker start (a)': 'søkerstart (A)', 'seekers start (a)': 'søkernes start (A)',
    'seeker end (b)': 'søkerslutt (B)', 'seekers end (b)': 'søkernes slutt (B)', 'your position': 'din posisjon' }[s] || (s.startsWith('a new ') ? 'et nytt sted (' + c(s.slice(6)) + ')' : s));
  const who = w => w === 'Your' ? 'Din' : 'Søkernes';

  // ---------- Sentences with names or numbers ----------
  const R = [
    [/^#(\d+) (.+)$/, (m, n, t) => '#' + n + ' ' + T(t)],
    // chat question sentences (first line of a message)
    [/^(.+?) We're (near|at) (.+)\.$/, (m, h, w, p) => T(h) + ' Vi er ' + (w === 'near' ? 'ved ' : 'på ') + p + '.'],
    [/^Radar: Are you within (.+) of us\?$/, (m, d) => 'Radar: Er du innenfor ' + d + ' fra oss?'],
    [/^Thermometer: We moved (.+), from (?:near |at )?(.+) to (?:near |at )?(.+)\. Are we hotter or colder\?$/, (m, d, a, b) => 'Termometer: Vi har flyttet oss ' + d + ', fra ' + a + ' til ' + b + '. Er vi varmere eller kaldere?'],
    [/^Matching: Are you in the same bydel as us\?$/, () => 'Samsvar: Er du i samme bydel som oss?'],
    [/^Matching: Is your nearest (.+) the same as ours\?$/, (m, k) => 'Samsvar: Er ' + (NEUT.has(c(k)) ? 'ditt nærmeste ' + c(k) + ' det samme som vårt?' : 'din nærmeste ' + c(k) + ' den samme som vår?')],
    [/^Measuring: Are you closer to or further from the coast than us\?$/, () => 'Måling: Er du nærmere eller lenger fra kysten enn oss?'],
    [/^Measuring: Compared to us, are you closer to or further from your nearest (.+)\?$/, (m, k) => 'Måling: Sammenlignet med oss, er du nærmere eller lenger unna ' + (NEUT.has(c(k)) ? 'ditt' : 'din') + ' nærmeste ' + c(k) + '?'],
    [/^Tentacles: Of all the (.+) within (.+) of us, which one are you closest to\?$/, (m, k, d) => 'Tentakler: Av alle ' + c(k) + ' innenfor ' + d + ' fra oss, hvilken er du nærmest?'],
    [/^Photo: Send us a photo of (.+)\.$/, (m, t) => 'Foto: Send oss et bilde av ' + t + '.'],
    [/^Answer to (.+?)(?: \(asked (?:near |at )(.+)\))?: ([^:]+)\.$/, (m, t, p, a) => 'Svar på ' + T(t) + (p ? ' (spurt ved ' + p + ')' : '') + ': ' + T(a) + '.'],
    // question titles
    [/^Thermometer \((.+) moved\)$/, (m, d) => 'Termometer (' + d + ' flyttet)'],
    [/^Matching: (.+)$/, (m, k) => 'Samsvar: ' + c(k)],
    [/^Measuring: (.+)$/, (m, k) => 'Måling: ' + c(k)],
    [/^Tentacles: (.+) within (.+)$/, (m, k, d) => 'Tentakler: ' + c(k) + ' innenfor ' + d],
    [/^Photo: (.+)$/, (m, t) => 'Foto: ' + t],
    // hider: why the answer is what it is
    [/^You are (.+) from the seekers \(radius (.+)\)\.$/, (m, a, b) => 'Du er ' + a + ' fra søkerne (radius ' + b + ').'],
    [/^You are (.+) from their start and (.+) from where they ended\.$/, (m, a, b) => 'Du er ' + a + ' fra startpunktet deres og ' + b + ' fra der de endte.'],
    [/^You are (.+) from the seekers, outside the (.+) range\.$/, (m, a, b) => 'Du er ' + a + ' fra søkerne, utenfor rekkevidden på ' + b + '.'],
    [/^You: (.+)\. Seekers: (.+)\.$/, (m, a, b) => 'Du: ' + ved(a) + '. Søkerne: ' + ved(b) + '.'],
    [/^Your nearest: (.+)\. Seekers' nearest: (.+)\.$/, (m, a, b) => 'Din nærmeste: ' + ved(a) + '. Søkernes nærmeste: ' + ved(b) + '.'],
    [/^Closest of the (\d+) in range: (.+)\.$/, (m, n, p) => 'Nærmest av de ' + n + ' innenfor rekkevidde: ' + p + '.'],
    // seekers on paper: drawing help
    [/^Draw a (.+) circle around where you asked \((.+)\)\. The hider is (inside|outside) it\.$/, (m, d, p, io) => 'Tegn en sirkel på ' + d + ' rundt der dere spurte (' + ved(p) + '). Gjemmeren er ' + (io === 'inside' ? 'innenfor' : 'utenfor') + ' den.'],
    [/^Draw a line halfway between A \((.+)\) and B \((.+)\), at right angles to your path\. The hider is on the (A|B) side\.$/, (m, a, b, s) => 'Tegn en linje midt mellom A (' + ved(a) + ') og B (' + ved(b) + '), vinkelrett på ruten deres. Gjemmeren er på ' + s + '-siden.'],
    [/^You were in bydel (.+)\. The hider is in (the same|a different) bydel\.$/, (m, b, s) => 'Dere var i bydel ' + b + '. Gjemmeren er i ' + (s === 'the same' ? 'samme bydel.' : 'en annen bydel.')],
    [/^Your nearest (.+) was (.+)\. The hider's nearest is (the same one|a different one)\.$/, (m, k, p, s) => 'Deres nærmeste ' + c(k) + ' var ' + p + '. Gjemmerens nærmeste er ' + (s === 'the same one' ? (NEUT.has(c(k)) ? 'det samme.' : 'den samme.') : (NEUT.has(c(k)) ? 'et annet.' : 'en annen.'))],
    [/^You were (.+) from the coast\. The hider is (closer to|further from) the coast than that\.$/, (m, d, s) => 'Dere var ' + d + ' fra kysten. Gjemmeren er ' + (s === 'closer to' ? 'nærmere' : 'lenger fra') + ' kysten enn det.'],
    [/^Your nearest (.+) was (.+), (.+) away\. Draw (.+) circles around every (.+): the hider is (inside|outside) all of them\.$/, (m, k, p, d, d2, k2, io) => 'Deres nærmeste ' + c(k) + ' var ' + p + ', ' + d + ' unna. Tegn sirkler på ' + d2 + ' rundt hver ' + c(k2) + ': gjemmeren er ' + (io === 'inside' ? 'innenfor alle.' : 'utenfor alle.')],
    [/^The hider is more than (.+) from where you asked \((.+)\)\.$/, (m, d, p) => 'Gjemmeren er mer enn ' + d + ' fra der dere spurte (' + ved(p) + ').'],
    [/^The hider is within (.+) of where you asked, and closer to (.+) than to any other (.+) in that range\.$/, (m, d, p, k) => 'Gjemmeren er innenfor ' + d + ' fra der dere spurte, og nærmere ' + p + ' enn ' + (NEUT.has(c(k)) ? 'noe annet ' : 'noen annen ') + c(k) + ' innenfor den rekkevidden.'],
    // form previews and states
    [/^(Your|Seekers') bydel: (.+)$/, (m, w, b) => who(w) + ' bydel: ' + b],
    [/^(Your|Seekers') nearest: (.+)$/, (m, w, p) => who(w) + ' nærmeste: ' + p],
    [/^(Your|Seekers') distance: (.+?)(?: to (.+))?$/, (m, w, d, p) => who(w) + ' avstand: ' + d + (p ? ' til ' + p : '')],
    [/^(\d+) (.+)\(s\) within (.+?)(: .*)?$/, (m, n, k, d, rest) => n + ' ' + (n === '1' ? c(k) : pl(c(k))) + ' innenfor ' + d + (rest || '')],
    [/^Distance travelled: (.+?)(?: \(less than the (.+) minimum!\))?$/, (m, d, min) => 'Tilbakelagt: ' + d + (min ? ' (mindre enn minimum på ' + min + '!)' : '')],
    [/^Hider draws (\d+), keeps (\d+)\.$/, (m, a, b) => 'Gjemmeren trekker ' + a + ', beholder ' + b + '.'],
    [/^(.+) \(set by hand\)$/, (m, p) => ved(p) + ' (satt manuelt)'],
    [/^Live GPS, (.+)$/, (m, p) => 'Live GPS, ' + ved(p)],
    [/^near (.+)$/, (m, p) => 'ved ' + p],
    [/^Got (an answer from the hider|a question from the seekers)\? Paste it here$/, (m, w) => 'Fått ' + (w.startsWith('an answer') ? 'svar fra gjemmeren' : 'et spørsmål fra søkerne') + '? Lim det inn her'],
    [/^Question #(\d+) is ready\.$/, (m, n) => 'Spørsmål #' + n + ' er klart.'],
    [/^Seekers: (.+)$/, (m, p) => 'Søkerne: ' + ved(p)],
    [/^Sent: (.+)$/, (m, a) => 'Sendt: ' + T(a)],
    [/^Draw cards \(draw (\d+), keep (\d+)\)$/, (m, a, b) => 'Trekk kort (trekk ' + a + ', behold ' + b + ')'],
    [/^Seek time (\S+)$/, (m, t) => 'Letetid ' + t],
    [/^Seek time (\S+) \+ (\d+) min time bonus in your hand =$/, (m, t, b) => 'Letetid ' + t + ' + ' + b + ' min tidsbonus på hånden ='],
    [/^(.+) timer done$/, (m, l) => l + ': tiden er ute'],
    [/^App version (.+)$/, (m, v) => 'Appversjon ' + v],
    [/^Map data © OpenStreetMap contributors, fetched (.+)\.$/, (m, d) => 'Kartdata © OpenStreetMap-bidragsytere, hentet ' + d + '.'],
    [/^(\d+) more, use the filter\.$/, (m, n) => n + ' til, bruk filteret.'],
    [/^Tap the map to set (.+)$/, (m, l) => 'Trykk i kartet for å sette ' + label(l)],
    [/^Map calculation failed: (.*)$/, (m, e) => 'Kartberegningen feilet: ' + e],
    [/^Saved #(\d+): (.+)$/, (m, n, a) => 'Lagret #' + n + ': ' + T(a)],
    [/^(Small|Medium|Large) game: (\d+) min hiding, (\d+) m zones$/, (m, s, h, z) => 'Spillstørrelse ' + SZ[s.toLowerCase()] + ': ' + h + ' min gjemmetid, ' + z + ' m soner'],
    [/^(.*)\. Check your internet connection\.$/, (m, e) => T(e) + '. Sjekk internettforbindelsen.'],
    [/^Delete question #(\d+)\?$/, (m, n) => 'Slette spørsmål #' + n + '?'],
    [/^Restore the OpenStreetMap list for (.+)\?$/, (m, k) => 'Gjenopprette OpenStreetMap-listen for ' + c(k) + '?'],
    [/^Name of the new (.+)$/, (m, k) => 'Navn på nytt sted (' + c(k) + ')'],
    [/^(.+) radius in metres$/, (m, k) => 'Radius for ' + c(k) + ' i meter'],
    // cards
    [/^Deck was built for (\w+) game\.$/, (m, s) => 'Kortstokken ble laget for et ' + (SZ[s] || s) + ' spill.'],
    [/^Rebuild for (\w+)$/, (m, s) => 'Lag på nytt for ' + (SZ[s] || s)],
    [/^(.+?)( answered)?: keep (\d+) of (\d+)$/, (m, r, ans, k, n) => T(r) + (ans ? ' besvart' : '') + ': behold ' + k + ' av ' + n],
    [/^Over your hand limit: discard (\d+) card\(s\)\.$/, (m, n) => 'Over grensen for hånden: kast ' + n + ' kort.'],
    [/^draw (\d+), keep (\d+)$/, (m, a, b) => 'trekk ' + a + ', behold ' + b],
    [/^Time bonuses \((\w+) game\)$/, (m, s) => 'Tidsbonuser (' + (SZ[s] || s) + ' spill)'],
    [/^Drew (\d+) card\(s\)$/, (m, n) => 'Trakk ' + n + ' kort'],
    [/^Played (.+)$/, (m, t) => 'Spilte ' + T(t)],
  ];

  function core(s) {
    if (Object.prototype.hasOwnProperty.call(W, s)) return W[s];
    for (const [re, f] of R) { const m = re.exec(s); if (m) return f(...m); }
    const q = /^"(.*)"$/.exec(s);
    if (q) { const t = core(q[1]); if (t != null) return '"' + t + '"'; }
    return null;
  }
  function T(s) { const t = core(s); return t == null ? s : t; }
  // Translate a piece of text, keeping the spaces around it.
  function tr(s) {
    if (!on || !s) return s;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    if (!m[2]) return s;
    const t = core(m[2]);
    return t == null ? s : m[1] + t + m[3];
  }
  // Chat messages: translate the sentence lines, never the HS code line.
  function msg(text) { return on ? String(text).split('\n').map(l => /^HS[?!]/.test(l) ? l : tr(l)).join('\n') : text; }

  // ---------- Live translation of the page ----------
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  const skip = el => !el || el.closest('textarea, script, style') || (el.closest('#map') && !el.closest('.gm-style-iw'));
  function fixText(n) { if (skip(n.parentElement)) return; const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
  function fixEl(el) {
    if (skip(el)) return;
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } }
  }
  function walk(n) {
    if (n.nodeType === 3) { fixText(n); return; }
    if (n.nodeType !== 1) return;
    fixEl(n);
    const it = document.createTreeWalker(n, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let x;
    while ((x = it.nextNode())) x.nodeType === 3 ? fixText(x) : fixEl(x);
  }
  function start() {
    if (!on) return;
    document.documentElement.lang = 'no';
    walk(document.body);
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'characterData') fixText(m.target);
        else if (m.type === 'attributes') fixEl(m.target);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    const oc = window.confirm.bind(window), op = window.prompt.bind(window);
    window.confirm = m => oc(tr(m));
    window.prompt = (m, d) => op(tr(m), d);
  }
  if (on) { if (document.body) start(); else document.addEventListener('DOMContentLoaded', start); }

  return { lang, on, tr, msg };
})();
