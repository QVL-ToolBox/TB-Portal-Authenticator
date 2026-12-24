import type { CanopLocale, CanopMessages } from "@canop/ui";

export const legalPagesMessages: Record<CanopLocale, CanopMessages> = {
  fr: {
    "auth.legal.effectiveDate": "En vigueur au {date}",
    "auth.legal.missingValue": "[À COMPLÉTER]",
    "auth.legal.editor.name.label": "Nom ou raison sociale",
    "auth.legal.editor.address.label": "Adresse",
    "auth.register.privacy.intro": "L'utilisation de vos données est expliquée dans la",
    "auth.register.privacy.linkText": "Politique de confidentialité",
    "auth.legalInfo.title": "Informations légales",
    "auth.legalInfo.cgu": "Les règles d'utilisation du service",
    "auth.legalInfo.notice": "Qui édite et héberge le site",
    "auth.legalInfo.privacy": "Vos données et vos droits",
    "auth.legalInfo.cookies": "Ce qui est gardé dans votre navigateur",
    "auth.privacy.title": "Politique de confidentialité",
    "auth.privacy.controller.title": "1. Qui est responsable de vos données",
    "auth.privacy.controller.body":
      "Le responsable du traitement est {editorName}, {editorAddress}. Cette politique couvre votre compte {appName} et la connexion aux services. Pour toute question ou demande sur vos données, écrivez à {contactEmail}.",
    "auth.privacy.data.title": "2. Les données enregistrées",
    "auth.privacy.data.intro":
      "Le nom, l'adresse e-mail et le mot de passe sont nécessaires pour créer un compte. Les autres données viennent de l'utilisation du compte. Sont enregistrés :",
    "auth.privacy.data.identity": "votre nom et votre adresse e-mail ;",
    "auth.privacy.data.password":
      "votre mot de passe, sous la forme d'une empreinte qui ne permet pas de le relire ;",
    "auth.privacy.data.account":
      "vos droits d'accès, l'état de votre compte, sa date de création et celle de sa dernière modification ;",
    "auth.privacy.data.terms":
      "les versions des Conditions Générales d'Utilisation que vous avez acceptées, avec la date ;",
    "auth.privacy.data.devices":
      "vos appareils : nom du navigateur et du système ou de l'application, première et dernière utilisation, dernière adresse IP ;",
    "auth.privacy.data.logins":
      "vos connexions : date et services auxquels votre compte donnait accès ;",
    "auth.privacy.data.sessions":
      "vos sessions ouvertes et vos demandes de réinitialisation du mot de passe ;",
    "auth.privacy.data.logs":
      "des journaux techniques : adresse IP, date, adresse demandée au serveur, identifiant de votre compte, nom de l'appareil et actions sur le compte (connexion, acceptation des Conditions Générales d'Utilisation, export, suppression).",
    "auth.privacy.purposes.title": "3. Pourquoi ces données sont utilisées",
    "auth.privacy.purposes.intro":
      "Chaque utilisation repose sur une base prévue par le Règlement (UE) 2016/679 (RGPD) :",
    "auth.privacy.purposes.account":
      "créer votre compte, vous connecter et appliquer vos droits d'accès : exécution du contrat, c'est-à-dire des Conditions Générales d'Utilisation ;",
    "auth.privacy.purposes.passwordReset":
      "vous envoyer un lien de réinitialisation du mot de passe à votre demande : exécution du contrat ;",
    "auth.privacy.purposes.security":
      "protéger les comptes, reconnaître les appareils et limiter les essais de connexion : intérêt légitime à sécuriser le service ;",
    "auth.privacy.purposes.termsProof":
      "garder la preuve de votre acceptation des Conditions Générales d'Utilisation : intérêt légitime à pouvoir la démontrer ;",
    "auth.privacy.purposes.usage":
      "compter les personnes connectées par service : intérêt légitime à suivre l'utilisation des services.",
    "auth.privacy.recipients.title": "4. Qui peut recevoir ces données",
    "auth.privacy.recipients.intro": "Selon les cas, ces données peuvent être vues ou reçues par :",
    "auth.privacy.recipients.administrators":
      "les administrateurs de {appName}, qui voient votre nom, votre adresse e-mail, vos droits d'accès, l'état de votre compte et vos appareils avec leur dernière adresse IP ;",
    "auth.privacy.recipients.host":
      "l'hébergeur indiqué dans les Mentions légales, chez qui les données sont stockées ;",
    "auth.privacy.recipients.cloudflare":
      "Cloudflare, qui achemine le trafic entre votre appareil et nos serveurs et traite donc votre adresse IP. Cette société est américaine : des données peuvent être traitées hors de l'Union européenne ;",
    "auth.privacy.recipients.brevo":
      "Brevo, qui envoie l'e-mail de réinitialisation du mot de passe et reçoit donc votre adresse e-mail et le contenu de ce message.",
    "auth.privacy.retention.title": "5. Combien de temps elles sont gardées",
    "auth.privacy.retention.intro": "La durée dépend du type de donnée :",
    "auth.privacy.retention.account":
      "compte et acceptations des Conditions Générales d'Utilisation : jusqu'à la suppression du compte ;",
    "auth.privacy.retention.devices":
      "appareils et leur dernière adresse IP : jusqu'à la suppression du compte ;",
    "auth.privacy.retention.logins":
      "historique des connexions : jusqu'à la suppression du compte ;",
    "auth.privacy.retention.loginsLimited":
      "historique des connexions : {loginHistoryMonths} mois, ou jusqu'à la suppression du compte si elle a lieu avant ;",
    "auth.privacy.retention.sessions":
      "sessions et demandes de réinitialisation du mot de passe : effacées automatiquement après leur expiration ;",
    "auth.privacy.retention.logs":
      "journaux techniques : pas de durée fixe, les plus anciens sont effacés quand la place réservée est pleine. Les lignes qui concernent votre compte y restent jusque-là, même après sa suppression ;",
    "auth.privacy.retention.backups":
      "sauvegardes : une donnée supprimée y reste encore environ {backupDays} jours.",
    "auth.privacy.rights.title": "6. Vos droits",
    "auth.privacy.rights.intro":
      "Écrivez à {contactEmail} pour exercer vos droits. La réponse est donnée en principe sous un mois. Vous pouvez demander :",
    "auth.privacy.rights.access": "à consulter vos données et à en recevoir une copie ;",
    "auth.privacy.rights.rectification": "à corriger une donnée fausse ou incomplète ;",
    "auth.privacy.rights.erasure": "à supprimer votre compte et vos données ;",
    "auth.privacy.rights.restriction": "à limiter l'utilisation de vos données ;",
    "auth.privacy.rights.objection":
      "à vous opposer aux utilisations fondées sur l'intérêt légitime ;",
    "auth.privacy.rights.portability":
      "à recevoir les données que vous avez fournies dans un format réutilisable ;",
    "auth.privacy.rights.afterDeath":
      "à fixer des consignes sur le sort de vos données après votre décès.",
    "auth.privacy.security.title": "7. Sécurité",
    "auth.privacy.security.body":
      "Les mots de passe ne sont jamais gardés en clair, les cookies de session ne peuvent pas être lus par le code des pages et le nombre d'essais de connexion est limité. Ces mesures réduisent les risques sans pouvoir les supprimer tous.",
    "auth.privacy.complaint.title": "8. Réclamation",
    "auth.privacy.complaint.body":
      "Si vous pensez que vos droits ne sont pas respectés, vous pouvez saisir la CNIL (Commission nationale de l'informatique et des libertés), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, ou déposer une plainte sur son site.",
    "auth.cookies.title": "Cookies et stockage",
    "auth.cookies.intro.title": "1. À quoi ils servent",
    "auth.cookies.intro.body":
      "La connexion à {appName} utilise des cookies et le stockage local de votre navigateur. Ils servent à vous connecter, à protéger votre compte et à retenir vos réglages, jamais à la publicité ni à la mesure d'audience. Les cookies sont aussi envoyés aux services qui partagent le même domaine.",
    "auth.cookies.session.title": "2. Session",
    "auth.cookies.session.intro":
      "Deux cookies vous gardent connecté. Le code des pages ne peut pas les lire et ils sont supprimés quand vous vous déconnectez :",
    "auth.cookies.session.token":
      "{cookiePrefix}_token : prouve que vous êtes connecté, 15 minutes ;",
    "auth.cookies.session.refresh":
      "{cookiePrefix}_refresh : prolonge la session sans redemander le mot de passe, 7 jours à partir du dernier renouvellement.",
    "auth.cookies.device.title": "3. Appareil",
    "auth.cookies.device.body":
      "{cookiePrefix}_device reconnaît l'appareil utilisé. Il permet de lister vos appareils et de refuser un appareil inconnu quand un compte est limité à certains appareils. Il est posé à la première connexion, dure 2 ans et reste en place après la déconnexion. Le code des pages ne peut pas le lire.",
    "auth.cookies.redirect.title": "4. Retour à la page demandée",
    "auth.cookies.redirect.body":
      "{redirectCookieName} retient la page que vous vouliez ouvrir avant la connexion, pour vous y ramener ensuite. Il dure 5 minutes au plus.",
    "auth.cookies.preferences.title": "5. Réglages",
    "auth.cookies.preferences.intro":
      "Ces réglages sont écrits dans le stockage local de votre navigateur seulement si vous les changez. Ils y restent jusqu'à ce que vous les effaciez :",
    "auth.cookies.preferences.theme": "le thème, clair ou sombre ;",
    "auth.cookies.preferences.language": "la langue.",
    "auth.cookies.noConsent.title": "6. Pourquoi il n'y a pas de bandeau",
    "auth.cookies.noConsent.body":
      "Ces éléments sont nécessaires au service que vous demandez ou gardent un réglage que vous avez choisi. Ils ne demandent donc pas d'accord préalable. Vous pouvez les effacer dans votre navigateur : vous serez alors déconnecté et vos réglages seront perdus.",
  },
  en: {
    "auth.legal.effectiveDate": "Effective as of {date}",
    "auth.legal.missingValue": "[TO BE COMPLETED]",
    "auth.legal.editor.name.label": "Name or company name",
    "auth.legal.editor.address.label": "Address",
    "auth.register.privacy.intro": "How your data is used is explained in the",
    "auth.register.privacy.linkText": "Privacy Policy",
    "auth.legalInfo.title": "Legal information",
    "auth.legalInfo.cgu": "The rules for using the service",
    "auth.legalInfo.notice": "Who publishes and hosts the site",
    "auth.legalInfo.privacy": "Your data and your rights",
    "auth.legalInfo.cookies": "What is kept in your browser",
    "auth.privacy.title": "Privacy Policy",
    "auth.privacy.controller.title": "1. Who is responsible for your data",
    "auth.privacy.controller.body":
      "The data controller is {editorName}, {editorAddress}. This policy covers your {appName} account and signing in to the services. For any question or request about your data, write to {contactEmail}.",
    "auth.privacy.data.title": "2. The data we store",
    "auth.privacy.data.intro":
      "Your name, email address and password are required to create an account. The other data comes from using the account. We store:",
    "auth.privacy.data.identity": "your name and email address;",
    "auth.privacy.data.password": "your password, as a hash that cannot be read back;",
    "auth.privacy.data.account":
      "your access rights, the status of your account, its creation date and the date it was last changed;",
    "auth.privacy.data.terms": "the versions of the Terms of Use you accepted, with the date;",
    "auth.privacy.data.devices":
      "your devices: name of the browser and system or of the application, first and last use, last IP address;",
    "auth.privacy.data.logins":
      "your sign-ins: date and services your account gave access to at the time;",
    "auth.privacy.data.sessions": "your open sessions and password reset requests;",
    "auth.privacy.data.logs":
      "technical logs: IP address, date, address requested on the server, your account identifier, device name and actions on the account (sign-in, acceptance of the Terms of Use, export, deletion).",
    "auth.privacy.purposes.title": "3. Why this data is used",
    "auth.privacy.purposes.intro":
      "Each use relies on a legal basis set out in Regulation (EU) 2016/679 (GDPR):",
    "auth.privacy.purposes.account":
      "creating your account, signing you in and applying your access rights: performance of the contract, that is, the Terms of Use;",
    "auth.privacy.purposes.passwordReset":
      "sending you a password reset link when you ask for one: performance of the contract;",
    "auth.privacy.purposes.security":
      "protecting accounts, recognising devices and limiting sign-in attempts: legitimate interest in keeping the service secure;",
    "auth.privacy.purposes.termsProof":
      "keeping proof that you accepted the Terms of Use: legitimate interest in being able to demonstrate it;",
    "auth.privacy.purposes.usage":
      "counting the people signed in per service: legitimate interest in monitoring how the services are used.",
    "auth.privacy.recipients.title": "4. Who may receive this data",
    "auth.privacy.recipients.intro": "Depending on the case, this data may be seen or received by:",
    "auth.privacy.recipients.administrators":
      "the administrators of {appName}, who can see your name, email address, access rights, account status and devices with their last IP address;",
    "auth.privacy.recipients.host":
      "the hosting provider named in the Legal notice, where the data is stored;",
    "auth.privacy.recipients.cloudflare":
      "Cloudflare, which carries the traffic between your device and our servers and therefore processes your IP address. It is a US company: data may be processed outside the European Union;",
    "auth.privacy.recipients.brevo":
      "Brevo, which sends the password reset email and therefore receives your email address and the content of that message.",
    "auth.privacy.retention.title": "5. How long it is kept",
    "auth.privacy.retention.intro": "This depends on the type of data:",
    "auth.privacy.retention.account":
      "account and acceptances of the Terms of Use: until the account is deleted;",
    "auth.privacy.retention.devices":
      "devices and their last IP address: until the account is deleted;",
    "auth.privacy.retention.logins": "sign-in history: until the account is deleted;",
    "auth.privacy.retention.loginsLimited":
      "sign-in history: {loginHistoryMonths} months, or until the account is deleted if that happens earlier;",
    "auth.privacy.retention.sessions":
      "sessions and password reset requests: erased automatically after they expire;",
    "auth.privacy.retention.logs":
      "technical logs: no fixed period, the oldest are erased when the space set aside for them is full. Entries about your account remain until then, even after it is deleted;",
    "auth.privacy.retention.backups":
      "backups: deleted data remains in them for about {backupDays} more days.",
    "auth.privacy.rights.title": "6. Your rights",
    "auth.privacy.rights.intro":
      "Write to {contactEmail} to exercise your rights. You will normally receive a reply within one month. You can ask to:",
    "auth.privacy.rights.access": "see your data and receive a copy of it;",
    "auth.privacy.rights.rectification": "correct inaccurate or incomplete data;",
    "auth.privacy.rights.erasure": "delete your account and your data;",
    "auth.privacy.rights.restriction": "restrict the use of your data;",
    "auth.privacy.rights.objection": "object to uses based on legitimate interest;",
    "auth.privacy.rights.portability": "receive the data you provided in a reusable format;",
    "auth.privacy.rights.afterDeath":
      "set instructions for what happens to your data after your death.",
    "auth.privacy.security.title": "7. Security",
    "auth.privacy.security.body":
      "Passwords are never stored in plain text, session cookies cannot be read by the code of the pages and the number of sign-in attempts is limited. These measures reduce the risks but cannot remove them all.",
    "auth.privacy.complaint.title": "8. Complaints",
    "auth.privacy.complaint.body":
      "If you believe your rights are not respected, you can contact the CNIL (the French data protection authority), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, France, or file a complaint on its website.",
    "auth.cookies.title": "Cookies and storage",
    "auth.cookies.intro.title": "1. What they are for",
    "auth.cookies.intro.body":
      "Signing in to {appName} uses cookies and your browser's local storage. They are used to sign you in, protect your account and remember your settings, never for advertising or audience measurement. The cookies are also sent to the services that share the same domain.",
    "auth.cookies.session.title": "2. Session",
    "auth.cookies.session.intro":
      "Two cookies keep you signed in. The code of the pages cannot read them and they are deleted when you sign out:",
    "auth.cookies.session.token":
      "{cookiePrefix}_token: proves that you are signed in, 15 minutes;",
    "auth.cookies.session.refresh":
      "{cookiePrefix}_refresh: extends the session without asking for the password again, 7 days from the last renewal.",
    "auth.cookies.device.title": "3. Device",
    "auth.cookies.device.body":
      "{cookiePrefix}_device recognises the device you are using. It makes it possible to list your devices and to refuse an unknown device when an account is limited to certain devices. It is set the first time you sign in, lasts 2 years and stays in place after you sign out. The code of the pages cannot read it.",
    "auth.cookies.redirect.title": "4. Returning to the requested page",
    "auth.cookies.redirect.body":
      "{redirectCookieName} remembers the page you wanted to open before signing in, so that you can be taken back to it. It lasts 5 minutes at most.",
    "auth.cookies.preferences.title": "5. Settings",
    "auth.cookies.preferences.intro":
      "These settings are written to your browser's local storage only if you change them. They stay there until you erase them:",
    "auth.cookies.preferences.theme": "the theme, light or dark;",
    "auth.cookies.preferences.language": "the language.",
    "auth.cookies.noConsent.title": "6. Why there is no banner",
    "auth.cookies.noConsent.body":
      "These items are necessary for the service you ask for or keep a setting you chose. They therefore do not require prior consent. You can erase them in your browser: you will then be signed out and your settings will be lost.",
  },
};
