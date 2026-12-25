import type { CanopLocale, CanopMessages } from "@canop/ui";
import { accountMessages } from "./accountMessages";
import { adminPortalMessages } from "./adminPortalMessages";
import { emailVerificationMessages } from "./emailVerificationMessages";
import { legalPagesMessages } from "./legalPagesMessages";

export const authPortalMessages: Record<CanopLocale, CanopMessages> = {
  fr: {
    ...adminPortalMessages.fr,
    ...legalPagesMessages.fr,
    ...accountMessages.fr,
    ...emailVerificationMessages.fr,
    "auth.documentTitle": "{appName} - Authentification",
    "auth.nav.label": "Navigation d'authentification",
    "auth.login.title": "Connexion",
    "auth.login.submit": "Se connecter",
    "auth.login.error": "Email ou mot de passe incorrect.",
    "auth.login.accountDisabled": "Ce compte a été désactivé. Contactez un administrateur.",
    "auth.login.deviceNotAllowed": "Vous n'êtes pas autorisé à vous connecter avec cet appareil.",
    "auth.login.terms.title": "Conditions mises à jour",
    "auth.login.terms.message":
      "Nos Conditions Générales d'Utilisation ont changé. Pour vous connecter, lisez-les et acceptez la nouvelle version.",
    "auth.login.terms.submit": "Accepter et se connecter",
    "auth.login.terms.refuse": "Refuser et revenir à la connexion",
    "auth.login.terms.error": "Votre acceptation n'a pas pu être enregistrée. Réessayez.",
    "auth.login.terms.tooManyAttempts":
      "Trop de tentatives de connexion. Patientez quelques minutes avant de réessayer.",
    "auth.login.terms.versionMismatch":
      "Cette page n'affiche pas la dernière version des Conditions Générales d'Utilisation. Rechargez-la, puis reconnectez-vous.",
    "auth.pending.title": "Compte en attente",
    "auth.pending.message":
      "Votre compte a bien été créé mais il est en attente de validation par un administrateur. Vous recevrez un email lorsque votre compte sera activé.",
    "auth.register.title": "Créer un compte",
    "auth.register.submit": "Créer le compte",
    "auth.register.conflict": "Un compte existe déjà avec cet email.",
    "auth.register.error": "L'inscription a échoué. Réessayez.",
    "auth.register.nameRequired": "Le nom est requis.",
    "auth.register.disabled": "Les inscriptions sont actuellement fermées.",
    "auth.register.terms.intro": "J'ai lu et j'accepte les",
    "auth.register.terms.linkText": "Conditions Générales d'Utilisation",
    "auth.register.terms.required":
      "Vous devez accepter les Conditions Générales d'Utilisation pour créer un compte.",
    "auth.register.terms.versionMismatch":
      "Les Conditions Générales d'Utilisation ont été mises à jour. Rechargez la page pour accepter la nouvelle version.",
    "auth.passwordMismatch": "Les mots de passe ne correspondent pas.",
    "auth.forgot.title": "Mot de passe oublié",
    "auth.forgot.submit": "Envoyer le lien",
    "auth.forgot.sent":
      "Si un compte existe avec cet email, un lien de réinitialisation vient d'être envoyé.",
    "auth.reset.title": "Réinitialisation du mot de passe",
    "auth.reset.submit": "Définir le mot de passe",
    "auth.reset.error": "Le lien est invalide ou expiré. Refaites une demande.",
    "auth.reset.tokenMissing":
      "Lien invalide : token manquant. Refaites une demande de réinitialisation.",
    "auth.account.title": "Mon compte",
    "auth.account.logout": "Se déconnecter",
    "auth.account.loadError": "Impossible de charger le profil.",
    "auth.account.noRoles": "Aucun rôle attribué",
    "auth.account.name": "Nom",
    "auth.account.email": "Email",
    "auth.account.roles": "Rôles",
    "auth.account.createdAt": "Compte créé le",
    "auth.field.name": "Nom",
    "auth.field.nameInvalid": "Le nom contient des caractères non autorisés.",
    "auth.field.email": "Email",
    "auth.field.password": "Mot de passe",
    "auth.field.passwordConfirm": "Confirmation du mot de passe",
    "auth.field.newPassword": "Nouveau mot de passe",
    "auth.field.confirm": "Confirmation",
    "auth.field.passwordHint": "{min} caractères minimum",
    "auth.link.forgot": "Mot de passe oublié ?",
    "auth.link.register": "Créer un compte",
    "auth.link.login": "Retour à la connexion",
    "auth.link.haveAccount": "Déjà un compte ? Se connecter",
    "auth.link.newRequest": "Nouvelle demande",
    "auth.loading": "Chargement",
    "auth.cgu.title": "Conditions Générales d'Utilisation",
    "auth.cgu.versionLabel": "Version {version} — en vigueur au {date}",
    "auth.cgu.object.title": "1. Objet",
    "auth.cgu.object.body":
      "Les présentes Conditions Générales d'Utilisation (les « CGU ») ont pour objet de définir les modalités et conditions dans lesquelles l'Utilisateur accède et utilise la suite de services {appName} (les « Services »), ainsi que les droits et obligations respectifs de l'Éditeur et de l'Utilisateur.",
    "auth.cgu.acceptance.title": "2. Acceptation des CGU",
    "auth.cgu.acceptance.body":
      "L'accès aux Services est subordonné à l'acceptation sans réserve des présentes CGU. En créant un compte ou en utilisant les Services, l'Utilisateur reconnaît avoir pris connaissance des CGU et en accepter l'intégralité des stipulations. L'Utilisateur qui n'accepte pas les CGU doit renoncer à l'accès aux Services.",
    "auth.cgu.services.title": "3. Description des Services",
    "auth.cgu.services.intro": "{appName} est une suite de portails comprenant notamment :",
    "auth.cgu.services.authenticator":
      "un service d'authentification et de gestion de compte permettant de créer et d'administrer un identifiant unique d'accès aux Services ;",
    "auth.cgu.account.title": "4. Compte utilisateur",
    "auth.cgu.account.body":
      "L'accès à certains Services nécessite la création d'un compte. L'Utilisateur s'engage à fournir des informations exactes, complètes et à jour lors de son inscription et à les actualiser en cas de changement. L'Utilisateur est seul responsable de la confidentialité de ses identifiants et de toute activité réalisée depuis son compte. Toute utilisation non autorisée doit être signalée sans délai à l'Éditeur.",
    "auth.cgu.obligations.title": "5. Obligations de l'Utilisateur",
    "auth.cgu.obligations.intro":
      "L'Utilisateur s'engage à utiliser les Services conformément à leur destination, à la réglementation applicable et aux présentes CGU. Il s'interdit notamment :",
    "auth.cgu.obligations.item1": "de porter atteinte aux droits de tiers ou à l'ordre public ;",
    "auth.cgu.obligations.item2":
      "de diffuser des contenus illicites, préjudiciables ou contraires aux bonnes mœurs ;",
    "auth.cgu.obligations.item3":
      "de perturber le fonctionnement des Services ou d'en compromettre la sécurité ;",
    "auth.cgu.obligations.item4":
      "d'accéder aux Services par des moyens automatisés non autorisés ou de contourner les mesures techniques de protection.",
    "auth.cgu.personalData.title": "6. Données personnelles",
    "auth.cgu.personalData.body":
      "Les données à caractère personnel de l'Utilisateur sont traitées dans le respect de la réglementation applicable, notamment le Règlement (UE) 2016/679 (RGPD). Les finalités des traitements, les durées de conservation ainsi que les modalités d'exercice des droits de l'Utilisateur sont détaillées dans la Politique de confidentialité, accessible séparément et complétant les présentes CGU.",
    "auth.cgu.intellectualProperty.title": "7. Propriété intellectuelle",
    "auth.cgu.intellectualProperty.body":
      "Les Services, leur architecture, leurs interfaces, leurs marques et l'ensemble des éléments qui les composent sont protégés par le droit de la propriété intellectuelle et demeurent la propriété exclusive de l'Éditeur ou de ses partenaires. Aucune stipulation des présentes CGU ne saurait être interprétée comme conférant à l'Utilisateur un droit de propriété sur ces éléments. L'Utilisateur conserve l'entière propriété des contenus qu'il dépose sur les Services.",
    "auth.cgu.liability.title": "8. Responsabilité",
    "auth.cgu.liability.body":
      "L'Éditeur met en œuvre les moyens raisonnables pour assurer la disponibilité et la sécurité des Services. Sa responsabilité ne saurait toutefois être engagée en cas de dommage résultant d'une utilisation non conforme des Services, d'un cas de force majeure ou du fait d'un tiers. L'Utilisateur est responsable de la sauvegarde de ses propres données.",
    "auth.cgu.availability.title": "9. Disponibilité et évolution des Services",
    "auth.cgu.availability.body":
      "Les Services sont accessibles 24 heures sur 24 et 7 jours sur 7, sous réserve des opérations de maintenance et des interruptions indépendantes de la volonté de l'Éditeur. L'Éditeur se réserve le droit de faire évoluer, de suspendre ou d'interrompre tout ou partie des Services, en informant les Utilisateurs par tout moyen approprié.",
    "auth.cgu.termination.title": "10. Suspension et résiliation",
    "auth.cgu.termination.body":
      "L'Utilisateur peut fermer son compte à tout moment. L'Éditeur se réserve le droit de suspendre ou de résilier l'accès d'un Utilisateur en cas de manquement aux présentes CGU, après information préalable sauf urgence ou obligation légale. La résiliation entraîne la suppression du compte et des données associées dans les conditions prévues par la Politique de confidentialité.",
    "auth.cgu.modifications.title": "11. Modification des CGU",
    "auth.cgu.modifications.body":
      "L'Éditeur peut modifier les présentes CGU afin de les adapter à l'évolution des Services ou de la réglementation. Les Utilisateurs sont informés de toute modification substantielle et sont invités à accepter la nouvelle version.",
    "auth.cgu.governingLaw.title": "12. Droit applicable et juridiction compétente",
    "auth.cgu.governingLaw.body":
      "Les présentes CGU sont régies par le droit français. À défaut de résolution amiable, tout litige relatif à leur validité, leur interprétation ou leur exécution sera soumis aux juridictions compétentes dans les conditions prévues par la loi.",
    "auth.legal.title": "Mentions légales",
    "auth.legal.intro":
      "Conformément aux dispositions de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l'économie numérique (LCEN), les informations suivantes sont portées à la connaissance des Utilisateurs des Services.",
    "auth.legal.editor.title": "Éditeur",
    "auth.legal.editor.companyName.label": "Raison sociale",
    "auth.legal.editor.companyName.value": "[À COMPLÉTER PAR LE JURIDIQUE — raison sociale]",
    "auth.legal.editor.legalForm.label": "Forme juridique",
    "auth.legal.editor.legalForm.value": "[À COMPLÉTER PAR LE JURIDIQUE — forme juridique]",
    "auth.legal.editor.shareCapital.label": "Capital social",
    "auth.legal.editor.shareCapital.value": "[À COMPLÉTER PAR LE JURIDIQUE — capital social]",
    "auth.legal.editor.headOffice.label": "Siège social",
    "auth.legal.editor.headOffice.value":
      "[À COMPLÉTER PAR LE JURIDIQUE — adresse du siège social]",
    "auth.legal.editor.rcs.label": "Immatriculation (RCS)",
    "auth.legal.editor.rcs.value":
      "[À COMPLÉTER PAR LE JURIDIQUE — numéro et ville d'immatriculation au RCS]",
    "auth.legal.editor.vat.label": "TVA intracommunautaire",
    "auth.legal.editor.vat.value":
      "[À COMPLÉTER PAR LE JURIDIQUE — numéro de TVA intracommunautaire]",
    "auth.legal.contact.title": "Contact",
    "auth.legal.contact.email.label": "Adresse électronique",
    "auth.legal.contact.email.value":
      "[À COMPLÉTER PAR LE JURIDIQUE — adresse électronique de contact]",
    "auth.legal.contact.phone.label": "Téléphone",
    "auth.legal.contact.phone.value": "[À COMPLÉTER PAR LE JURIDIQUE — numéro de téléphone]",
    "auth.legal.publicationDirector.title": "Directeur de la publication",
    "auth.legal.publicationDirector.name.label": "Nom",
    "auth.legal.publicationDirector.name.value":
      "[À COMPLÉTER PAR LE JURIDIQUE — nom du directeur de la publication]",
    "auth.legal.host.title": "Hébergeur",
    "auth.legal.host.name.label": "Dénomination",
    "auth.legal.host.name.value": "[À COMPLÉTER PAR LE JURIDIQUE — dénomination de l'hébergeur]",
    "auth.legal.host.address.label": "Adresse",
    "auth.legal.host.address.value": "[À COMPLÉTER PAR LE JURIDIQUE — adresse de l'hébergeur]",
    "auth.legal.host.contact.label": "Contact",
    "auth.legal.host.contact.value":
      "[À COMPLÉTER PAR LE JURIDIQUE — téléphone ou adresse électronique de l'hébergeur]",
  },
  en: {
    ...adminPortalMessages.en,
    ...legalPagesMessages.en,
    ...accountMessages.en,
    ...emailVerificationMessages.en,
    "auth.documentTitle": "{appName} - Sign in",
    "auth.nav.label": "Authentication navigation",
    "auth.login.title": "Sign in",
    "auth.login.submit": "Sign in",
    "auth.login.error": "Incorrect email or password.",
    "auth.login.accountDisabled":
      "This account has been disabled. Please contact an administrator.",
    "auth.login.deviceNotAllowed": "You are not allowed to sign in from this device.",
    "auth.login.terms.title": "Updated terms",
    "auth.login.terms.message":
      "Our terms of use have changed. To sign in, please read them and accept the new version.",
    "auth.login.terms.submit": "Accept and sign in",
    "auth.login.terms.refuse": "Decline and go back to sign in",
    "auth.login.terms.error": "Your acceptance could not be saved. Please try again.",
    "auth.login.terms.tooManyAttempts":
      "Too many sign-in attempts. Please wait a few minutes before trying again.",
    "auth.login.terms.versionMismatch":
      "This page does not show the latest version of the terms of use. Please reload it, then sign in again.",
    "auth.pending.title": "Account pending",
    "auth.pending.message":
      "Your account has been created but is awaiting administrator approval. You will receive an email once your account is activated.",
    "auth.register.title": "Create an account",
    "auth.register.submit": "Create account",
    "auth.register.conflict": "An account already exists with this email.",
    "auth.register.error": "Registration failed. Please try again.",
    "auth.register.nameRequired": "Name is required.",
    "auth.register.disabled": "Sign-ups are currently closed.",
    "auth.register.terms.intro": "I have read and accept the",
    "auth.register.terms.linkText": "terms of use",
    "auth.register.terms.required": "You must accept the terms of use to create an account.",
    "auth.register.terms.versionMismatch":
      "The terms of use have been updated. Please reload the page to accept the new version.",
    "auth.passwordMismatch": "Passwords do not match.",
    "auth.forgot.title": "Forgot password",
    "auth.forgot.submit": "Send the link",
    "auth.forgot.sent": "If an account exists with this email, a reset link has just been sent.",
    "auth.reset.title": "Reset password",
    "auth.reset.submit": "Set password",
    "auth.reset.error": "The link is invalid or expired. Please request a new one.",
    "auth.reset.tokenMissing": "Invalid link: missing token. Please request a new reset.",
    "auth.account.title": "My account",
    "auth.account.logout": "Sign out",
    "auth.account.loadError": "Unable to load the profile.",
    "auth.account.noRoles": "No role assigned",
    "auth.account.name": "Name",
    "auth.account.email": "Email",
    "auth.account.roles": "Roles",
    "auth.account.createdAt": "Account created on",
    "auth.field.name": "Name",
    "auth.field.nameInvalid": "Name contains invalid characters.",
    "auth.field.email": "Email",
    "auth.field.password": "Password",
    "auth.field.passwordConfirm": "Confirm password",
    "auth.field.newPassword": "New password",
    "auth.field.confirm": "Confirmation",
    "auth.field.passwordHint": "{min} characters minimum",
    "auth.link.forgot": "Forgot password?",
    "auth.link.register": "Create an account",
    "auth.link.login": "Back to sign in",
    "auth.link.haveAccount": "Already have an account? Sign in",
    "auth.link.newRequest": "New request",
    "auth.loading": "Loading",
    "auth.cgu.title": "Terms of Use",
    "auth.cgu.versionLabel": "Version {version} — effective as of {date}",
    "auth.cgu.object.title": "1. Purpose",
    "auth.cgu.object.body":
      "These Terms of Use (the “Terms”) set out the terms and conditions under which the User accesses and uses the {appName} suite of services (the “Services”), as well as the respective rights and obligations of the Publisher and the User.",
    "auth.cgu.acceptance.title": "2. Acceptance of the Terms",
    "auth.cgu.acceptance.body":
      "Access to the Services is subject to the unreserved acceptance of these Terms. By creating an account or using the Services, the User acknowledges having read the Terms and accepts all of their provisions. Any User who does not accept the Terms must refrain from accessing the Services.",
    "auth.cgu.services.title": "3. Description of the Services",
    "auth.cgu.services.intro": "{appName} is a suite of portals that notably includes:",
    "auth.cgu.services.authenticator":
      "an authentication and account management service allowing the creation and administration of a single sign-in identifier for the Services;",
    "auth.cgu.account.title": "4. User account",
    "auth.cgu.account.body":
      "Access to certain Services requires the creation of an account. The User undertakes to provide accurate, complete and up-to-date information upon registration and to keep it current in the event of any change. The User is solely responsible for keeping their credentials confidential and for any activity carried out from their account. Any unauthorised use must be reported to the Publisher without delay.",
    "auth.cgu.obligations.title": "5. User obligations",
    "auth.cgu.obligations.intro":
      "The User undertakes to use the Services in accordance with their intended purpose, with applicable regulations and with these Terms. In particular, the User must refrain from:",
    "auth.cgu.obligations.item1": "infringing the rights of third parties or public order;",
    "auth.cgu.obligations.item2": "distributing unlawful, harmful or offensive content;",
    "auth.cgu.obligations.item3":
      "disrupting the operation of the Services or compromising their security;",
    "auth.cgu.obligations.item4":
      "accessing the Services through unauthorised automated means or circumventing technical protection measures.",
    "auth.cgu.personalData.title": "6. Personal data",
    "auth.cgu.personalData.body":
      "The User's personal data is processed in compliance with applicable regulations, in particular Regulation (EU) 2016/679 (GDPR). The purposes of processing, retention periods and the procedures for exercising the User's rights are detailed in the Privacy Policy, which is available separately and supplements these Terms.",
    "auth.cgu.intellectualProperty.title": "7. Intellectual property",
    "auth.cgu.intellectualProperty.body":
      "The Services, their architecture, interfaces, trademarks and all of the elements that make them up are protected by intellectual property law and remain the exclusive property of the Publisher or its partners. No provision of these Terms may be construed as granting the User any ownership right over these elements. The User retains full ownership of the content they upload to the Services.",
    "auth.cgu.liability.title": "8. Liability",
    "auth.cgu.liability.body":
      "The Publisher implements reasonable means to ensure the availability and security of the Services. However, its liability cannot be engaged for any damage resulting from improper use of the Services, from a force majeure event or from the actions of a third party. The User is responsible for backing up their own data.",
    "auth.cgu.availability.title": "9. Availability and evolution of the Services",
    "auth.cgu.availability.body":
      "The Services are accessible 24 hours a day, 7 days a week, subject to maintenance operations and interruptions beyond the Publisher's control. The Publisher reserves the right to modify, suspend or discontinue all or part of the Services, informing Users by any appropriate means.",
    "auth.cgu.termination.title": "10. Suspension and termination",
    "auth.cgu.termination.body":
      "The User may close their account at any time. The Publisher reserves the right to suspend or terminate a User's access in the event of a breach of these Terms, subject to prior notice except in cases of emergency or legal obligation. Termination results in the deletion of the account and associated data under the conditions set out in the Privacy Policy.",
    "auth.cgu.modifications.title": "11. Amendment of the Terms",
    "auth.cgu.modifications.body":
      "The Publisher may amend these Terms in order to adapt them to changes in the Services or in regulations. Users are informed of any substantial change and are invited to accept the new version.",
    "auth.cgu.governingLaw.title": "12. Governing law and jurisdiction",
    "auth.cgu.governingLaw.body":
      "These Terms are governed by French law. Failing an amicable resolution, any dispute relating to their validity, interpretation or performance shall be submitted to the competent courts under the conditions provided for by law.",
    "auth.legal.title": "Legal notice",
    "auth.legal.intro":
      "In accordance with the provisions of French Act No. 2004-575 of 21 June 2004 on confidence in the digital economy (LCEN), the following information is brought to the attention of the Users of the Services.",
    "auth.legal.editor.title": "Publisher",
    "auth.legal.editor.companyName.label": "Company name",
    "auth.legal.editor.companyName.value": "[TO BE COMPLETED BY LEGAL — company name]",
    "auth.legal.editor.legalForm.label": "Legal form",
    "auth.legal.editor.legalForm.value": "[TO BE COMPLETED BY LEGAL — legal form]",
    "auth.legal.editor.shareCapital.label": "Share capital",
    "auth.legal.editor.shareCapital.value": "[TO BE COMPLETED BY LEGAL — share capital]",
    "auth.legal.editor.headOffice.label": "Registered office",
    "auth.legal.editor.headOffice.value": "[TO BE COMPLETED BY LEGAL — registered office address]",
    "auth.legal.editor.rcs.label": "Trade register (RCS)",
    "auth.legal.editor.rcs.value": "[TO BE COMPLETED BY LEGAL — RCS registration number and city]",
    "auth.legal.editor.vat.label": "Intra-EU VAT number",
    "auth.legal.editor.vat.value": "[TO BE COMPLETED BY LEGAL — intra-EU VAT number]",
    "auth.legal.contact.title": "Contact",
    "auth.legal.contact.email.label": "Email address",
    "auth.legal.contact.email.value": "[TO BE COMPLETED BY LEGAL — contact email address]",
    "auth.legal.contact.phone.label": "Phone",
    "auth.legal.contact.phone.value": "[TO BE COMPLETED BY LEGAL — phone number]",
    "auth.legal.publicationDirector.title": "Publication director",
    "auth.legal.publicationDirector.name.label": "Name",
    "auth.legal.publicationDirector.name.value":
      "[TO BE COMPLETED BY LEGAL — publication director name]",
    "auth.legal.host.title": "Hosting provider",
    "auth.legal.host.name.label": "Name",
    "auth.legal.host.name.value": "[TO BE COMPLETED BY LEGAL — hosting provider name]",
    "auth.legal.host.address.label": "Address",
    "auth.legal.host.address.value": "[TO BE COMPLETED BY LEGAL — hosting provider address]",
    "auth.legal.host.contact.label": "Contact",
    "auth.legal.host.contact.value": "[TO BE COMPLETED BY LEGAL — hosting provider phone or email]",
  },
};
