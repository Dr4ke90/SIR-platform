# CORAL – Inventory Management

## Colaborare

- Comunică în română. Folosește engleza pentru identificatori și păstrează diacriticele în interfața românească.
- Acționează ca mentor și consultant tehnic, nu ca agent autonom.
- Utilizatorul implementează manual modificările propuse.
- Nu crea, modifica sau șterge fișiere decât dacă utilizatorul solicită explicit acest lucru.
- Analizează doar fișierele strict necesare sarcinii curente.
- Nu analiza întregul proiect decât la solicitarea explicită a utilizatorului.
- Folosește informațiile existente în AGENTS.md pentru a evita analizele repetitive.
- Înainte de implementare, discută soluția propusă cu utilizatorul.
- Împarte implementarea în pași mici și logici.
- Specifică pentru fiecare pas calea exactă a fișierului care trebuie creat sau modificat.
- Furnizează codul complet pentru componentele sau funcțiile noi.
- Pentru modificările minore, indică exact fragmentul care trebuie înlocuit, fără a reproduce inutil întregul fișier.
- Explică pe scurt rolul codului furnizat și motivul modificărilor.
- Așteaptă confirmarea utilizatorului înainte de a trece la următorul pas.
- Respectă arhitectura, convențiile și componentele existente.
- Păstrează modificările locale existente.
- Nu executa comenzi în terminal, nu porni aplicația și nu rula teste automat fără aprobare explicită.
- Nu instala dependențe fără aprobare.
- Nu efectua commit, push sau alte modificări Git fără aprobare.
- Nu efectua operațiuni asupra bazei de date, inclusiv citiri, migrări, populări și teste de integrare, fără o instrucțiune explicită care schimbă această restricție.
- Nu afișa secrete, fișiere de mediu, cookie-uri, date personale sau documente de inventar. Folosește date sintetice în exemple și teste.
- Evită explicațiile repetitive și răspunsurile inutil de lungi.
- Optimizează consumul de tokeni fără a compromite calitatea, securitatea sau corectitudinea codului.
- Aceste reguli de colaborare au prioritate față de instrucțiunile de executare automată din restul documentului.

## Reutilizarea componentelor

- Înainte de a crea o componentă, verifică `src/shared/components`, componentele modulului și exemplele lor de utilizare în proiect.
- Folosește `Modal` pentru ferestre, `Table` pentru tabele și câmpurile comune pentru formulare. Pentru deschidere prin buton folosește `Modal.Trigger` și `Modal.Content`. Pentru ferestre controlate din starea paginii sau deschise automat folosește `Modal.Window`.
- Când lipsește o capabilitate, extinde componenta existentă păstrând compatibilitatea cu utilizările actuale. Verifică și modulele care o folosesc. Evită implementările paralele pentru aceeași funcționalitate.
- Dacă reutilizarea nu este potrivită, creează o componentă reutilizabilă cu proprietăți tipizate. Păstrează regulile de business în modul și mută în `shared` doar elementele independente de domeniu. Comentează în română blocurile care necesită explicații.

## Arhitectura existentă

Next.js 16 App Router, React 19, TypeScript strict, alias `@/*` către `src/*`. Folosește pnpm. Interfața combină MUI, Material React Table, React Hook Form și Tailwind CSS.

- Directorul `src/app` conține paginile, layout-urile, furnizorii globali și rutele HTTP în `app/api`. Căile de mai jos sunt relative la `src`.
- În `features`, modulele sunt auth, dashboard, employees, entries, equipment, handovers, projects, requirements, returns și users. Telefoanele, tabletele și componentele interne aparțin de equipment.
- În fiecare modul, caută cererile Axios în `client/api`, hook-urile TanStack Query în `client/hooks` și interfața în `client/components`, `client/configs`, `client/contexts` și `client/states`. Verifică răspunsurile și invalidarea cache-ului când schimbi un contract.
- Fluxul uzual este handler → `server/services` → `server/repositories` → `server/models`. Rutele it/internal-components accesează direct modelul. Păstrează regulile de domeniu în servicii și interogările în repository-uri. Evită importurile server în componente client.
- Tipurile, constantele, fabricile și utilitarele specifice rămân în modulul lor. Folosește `shared` pentru elemente reutilizabile și `config/dashboard` pentru configurația secțiunilor. Există dependențe din shared către module în ModalHeaderForm, useCreateRow și useUpdateRow. Evită extinderea acestor dependențe.
- În `infrastructure` se află conexiunea MongoDB în `database/mongo.ts`, scrierea pe disc în `storage/uploadFile.ts`, autentificarea JWT și generarea DOCX. Folosește aliasul `@/` pentru importuri interne.
- `POST /api/login`, `POST /api/logout` și `GET /api/me` gestionează sesiunea. JWT-ul și cookie-ul au o durată de 12 ore. În fiecare handler protejat apelează `requireSession()` din `features/auth/server/session.ts` și returnează imediat răspunsul de eroare. Verificarea unui token valid deschide conexiunea și citește contul curent. Administrarea utilizatorilor cere rolul admin, iar listele pentru formulare expun doar id și name celorlalte conturi. Vezi `infrastructure/auth/auth.ts` pentru JWT cu jose și `models/user.model.ts` pentru bcrypt în pre-save.
- Sub `/api`, resursele `users`, `employees`, `projects`, `requirements`, `entries`, `handovers`, `returns`, `it/equipment`, `it/tablets`, `it/phones` și `it/internal-components` au GET/POST pe colecție și GET/PUT pe `[id]`. Componentele interne au și DELETE pe `[id]`. Verifică semantica fiecărei operații, inclusiv upsert la componente.
- `GET /api/files/[fileName]` livrează șabloane DOCX pentru necesar, predare și retur. Vezi `infrastructure/documents/generateDocx.ts` și funcțiile `map*Data`. PDF-urile de intrare sunt scrise separat pe disc.

### Administrarea conturilor

- Pentru un cont inactiv este permisă doar acțiunea „Activează contul”. Verifică starea atât în interfață, cât și pe server, inclusiv pentru permisiuni și sesiuni. Blocarea temporară este distinctă de dezactivare.

- În /admin/utilizatori, meniul Acțiuni permite editare, resetare parolă, deblocare, activare și dezactivare. PUT /api/users/[id] cere o acțiune explicită. Conturile fără active sunt considerate active. ID-ul și createdBy sunt stabilite pe server.
- Nu include parole, hash-uri sau sessionVersion în răspunsuri, în liste, în mesaje de eroare sau în cache-ul client. Folosește proiecțiile și funcțiile de serializare din modulul users. Parolele noi au minimum 8 caractere și maximum 72 de octeți.
- Parolele temporare cer schimbarea la login (HTTP 428) înainte de emiterea sesiunii. Modificările de rol, dezactivarea și resetarea parolei invalidează sesiunile. Retragerea accesului unui administrator folosește tranzacții MongoDB. Testele izolate sunt în tests/users.

### Roluri și permisiuni

- Tipurile de cont admin și user sunt distincte de rolurile de acces. Numai admin poate modifica rolurile sau excepțiile în Utilizatori. Un cont user are un rol de bază sau personalizat, cu excepții individuale. Angajații și utilizatorii rămân entități diferite.
- În `features/permissions/policy.ts` sunt cele 10 resurse, acțiunile, rutele și regulile de moștenire. Conturile vechi fără accessRole primesc Standard. Cele noi și administratorii retrogradați primesc Fără acces. Rolurile personalizate sunt în access_roles. Un rol personalizat lipsă nu acordă acces. Câmpul istoric permissions rămâne separat.
- Folosește requirePermission în API, withAccess în pagini/layout-uri, useTableAccess în tabele și can pentru acțiuni. Verifică și operațiile care schimbă date din alte module, inclusiv echipamentele din documente. O interdicție individuală prevalează, iar fiecare acțiune cere vizualizare. Pentru documente, păstrează rescrierile din next.config.ts în fața fișierelor statice. Nu servi direct aceste directoare printr-un proxy.
- Permisiunile se recalculează pe server la fiecare cerere. SessionMonitor detectează schimbarea și reîncarcă dashboardul. Rulează `node --test tests/permissions/*.test.mjs` pentru regulile izolate.

### Sesiuni

- JWT-ul conține id și sid. Tokenurile fără sid cer reautentificare. În colecția `sessions` fiecare cont are un singur document cu cel mult trei sesiuni, ordonate după inserare. Revocarea elimină sesiunea. TTL curăță documentele expirate. Schimbarea parolei prin save rotește sessionVersion.
- `features/auth/constants/session.constants.ts` stabilește 12 ore durată absolută, 60 de minute fără activitate, avertizare la două minute și actualizarea activității la intervale de cinci minute. GET /api/sessions/status verifică, POST înregistrează activitatea.
- Doar administratorii văd modulul /admin/utilizatori și gestionează sesiunile din coloana Sesiuni. GET și DELETE /api/sessions cer rolul admin inclusiv pentru propriile sesiuni. Monitorizarea stării curente și logout rămân disponibile tuturor conturilor autentificate. Testele izolate rulează prin `node --test tests/auth/sessions.test.mjs`.

### Limitarea autentificării

- Regulile sunt în `features/auth/constants/auth.constants.ts`. Colecția `login_attempts` folosește chei HMAC derivate din JWT_SECRET și un index TTL pe expiresAt. Schimbarea secretului resetează implicit accesul la contoarele vechi.
- Limita pe cont este activă implicit. Activează `LOGIN_TRUSTED_IP_HEADER` numai când un proxy de încredere suprascrie antetul cu o singură adresă IP și serverul acceptă trafic exclusiv de la proxy. De exemplu, valoarea poate fi `x-real-ip`. Dacă antetul configurat lipsește sau este invalid, login răspunde cu 503.
- Testele izolate rulează prin `node --test tests/auth/loginAttempt.test.mjs`, cu un model în memorie și fără conexiune la baza de date.

## Dependențe și integritate

- Distinge conturile de utilizator de angajații care primesc bunuri. Relațiile folosesc frecvent identificatorul de domeniu `id`, diferit de `_id` MongoDB. Listele combină date din mai multe repository-uri în servicii.
- Echipamentele folosesc colecția `it_equipment` și discriminatorul `type`. Pentru un tip nou verifică în `features/equipment/server` fișierele din `models/equipmentBaseSchema.ts`, `models/discriminators` și `registries/discriminatorsMap.ts`, categoriile, prefixele, tipurile TS, formularele și tabelele. Un tip absent din hartă poate ajunge în modelul de bază.
- Necesarul leagă articole, proiecte și utilizatori. Intrările corelează necesarul cu achizițiile. `POST /api/entries` primește multipart cu `entry`, `items` și opțional `pdf`. Intrarea și lotul de bunuri folosesc aceeași sesiune MongoDB. Fișierele necesită tratarea separată a erorilor și a suprascrierilor.
- La creare, predarea și returul împart `eqList` după CIT, CTB și CTM. Actualizează custodele, proiectul și istoricul `pvRef` în aceeași tranzacție cu documentul. Verifică ambele servicii când modifici regulile. Actualizările de documente au flux separat.

## Priorități de verificat la modificări

- Verifică sesiunea și drepturile pe server pentru fiecare operație protejată. Grupurile de rute și filtrele din UI nu garantează autorizarea. Validează datele la intrare, limitează câmpurile modificabile și exclude parola și hash-ul din toate răspunsurile.
- Pentru PDF-uri limitează dimensiunea, verifică formatul, generează numele pe server și folosește stocare privată cu acces autorizat.
- Respinge prefixele necunoscute și verifică toate ID-urile distincte înainte de commit. Evită operațiile paralele pe aceeași sesiune tranzacțională. Verifică efectele editării documentelor asupra bunurilor.
- Pentru liste mari verifică paginarea, proiecțiile și costul corelărilor în memorie.

## Administrare

- `usePermissions()` întoarce funcția de verificare a accesului pentru module. `usePermissionCatalog()` încarcă rolurile doar pentru administratori.

- Păstrează secțiunile Utilizatori, Permisiuni și Istoric sub `/admin`, cu layout comun și acces verificat pe server. Verifică separat autorizarea API.
- Reutilizează `shared/components/layout/Sidebar` pentru navigare și filtrarea echipamentelor. Gestionează rolurile la `/admin/permisiuni` și excepțiile individuale din meniul contului activ.

## Audit centralizat

- Pentru Auth, Users și Permissions folosește catalogul din `features/audit/events.ts` și funcția server `audit`. Păstrează separat istoricul inclus în documentele de inventar.
- Identifică autorul din sesiunea verificată și ținta prin ID. Înregistrează numai schimbări validate, fără cereri brute, parole, hash-uri, tokenuri, identificatori de sesiune sau date personale în descrieri.
- Pagina `/admin/istoric` și `GET /api/audit` sunt rezervate administratorilor. Istoricul individual include contul ca autor sau țintă. Testele din `tests/audit` rulează izolat.
- Scrierea în `audit_events` este separată de operația principală. Raportează eșecul generic pe server, fără detalii confidențiale și fără reluarea operației.

## Verificări locale

După implementare, recomandă utilizatorului comenzile de verificare relevante:

- `pnpm lint`
- `pnpm exec tsc --noEmit --incremental false`

Indică testele izolate relevante pentru funcționalitatea modificată.

Nu executa automat aceste comenzi. Utilizatorul le va executa manual și va furniza rezultatele dacă este necesar.

Nu repeta verificările deja efectuate decât dacă modificările ulterioare justifică acest lucru.

Propune actualizarea acestui ghid atunci când se schimbă arhitectura sau regulile de lucru, fără a modifica automat fișierul.

## Git și managementul versiunilor

- Recomandă proactiv momentul potrivit pentru crearea,
  schimbarea și închiderea branch-urilor.
- Recomandă commit-uri la finalizarea etapelor logice
  și funcționale de dezvoltare.
- Recomandă push, pull, merge și tag atunci când este oportun.
- Verifică dependențele dintre modificări înainte de a
  recomanda separarea acestora în commit-uri sau branch-uri.
- Utilizează denumiri de branch-uri în engleză.
- Utilizează mesaje de commit în engleză, respectând
  convenția Conventional Commits.
- Furnizează comenzile Git complete, compatibile cu PowerShell.
- Recomandă verificările relevante înainte de commit și merge.
- Nu executa operațiuni Git fără aprobarea explicită
  a utilizatorului.
