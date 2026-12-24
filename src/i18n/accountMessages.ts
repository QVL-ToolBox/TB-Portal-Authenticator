import type { CanopLocale, CanopMessages } from "@canop/ui";

export const accountMessages: Record<CanopLocale, CanopMessages> = {
  fr: {
    "auth.account.currentPassword": "Mot de passe actuel",
    "auth.account.cancel": "Annuler",
    "auth.account.export.title": "Exporter mes données",
    "auth.account.export.description":
      "Téléchargez un fichier JSON avec les données de votre compte : profil, acceptations des Conditions Générales d'Utilisation, appareils et connexions.",
    "auth.account.export.start": "Exporter mes données",
    "auth.account.export.submit": "Télécharger le fichier",
    "auth.account.export.done": "Votre fichier est prêt, son téléchargement est lancé.",
    "auth.account.export.otherServices":
      "Ce fichier ne contient pas les données enregistrées dans les applications suivantes. Si vous les utilisez, demandez-les dans chacune d'elles :",
    "auth.account.export.error":
      "Le fichier n'a pas pu être récupéré. Vérifiez votre connexion internet, puis réessayez.",
    "auth.account.deletion.title": "Supprimer mon compte",
    "auth.account.deletion.intro": "La suppression est définitive. Voici ce qu'elle entraîne :",
    "auth.account.deletion.consequence.account":
      "votre profil, vos appareils et l'historique de vos connexions sont effacés ;",
    "auth.account.deletion.consequence.access":
      "vous ne pouvez plus vous connecter aux services {appName} avec ce compte ;",
    "auth.account.deletion.consequence.services":
      "vos données sont aussi effacées dans les applications qui le permettent. Les autres vous seront indiquées après la suppression ;",
    "auth.account.deletion.consequence.backups":
      "une copie peut rester un temps limité dans les sauvegardes.",
    "auth.account.deletion.exportFirst":
      "Pour garder une copie de vos données, exportez-les avant.",
    "auth.account.deletion.start": "Supprimer mon compte",
    "auth.account.deletion.continue": "Continuer",
    "auth.account.deletion.confirmTitle": "Supprimer définitivement ce compte ?",
    "auth.account.deletion.confirmMessage":
      "Votre compte et ses données vont être effacés. Vous ne pourrez pas revenir en arrière.",
    "auth.account.deletion.confirm": "Supprimer",
    "auth.account.deletion.error":
      "La suppression a été refusée et votre compte est conservé. Réessayez plus tard.",
    "auth.account.deletion.unconfirmed":
      "Nous ne savons pas si la suppression a abouti. Vérifiez votre connexion internet, patientez une minute, puis rechargez cette page : si votre compte existe encore, vous pourrez recommencer.",
    "auth.account.deleted.title": "Compte supprimé",
    "auth.account.deleted.message": "Votre compte a été supprimé et vous êtes déconnecté.",
    "auth.account.deleted.uncoveredServices":
      "Les applications suivantes n'effacent pas encore les données automatiquement. Si vous les avez utilisées, demandez l'effacement à leur administrateur :",
    "auth.account.error.invalidPassword": "Mot de passe incorrect. Vérifiez-le, puis réessayez.",
    "auth.account.error.tooManyAttempts":
      "Trop d'essais. Patientez quelques minutes avant de réessayer.",
    "auth.account.error.tooManyAttemptsFor": "Trop d'essais. Réessayez dans {minutes} min.",
    "auth.account.error.lastAdmin":
      "Vous êtes le dernier administrateur actif : votre compte ne peut pas être supprimé et rien n'a été effacé. Donnez d'abord ce rôle à une autre personne, puis recommencez.",
    "auth.account.error.erasureIncomplete":
      "Une application n'a pas confirmé l'effacement de vos données. Votre compte est conservé, mais une partie de vos données a pu être effacée dans d'autres applications. Réessayez dans quelques minutes.",
    "auth.account.error.pending":
      "Votre compte est en attente de validation. Cette action sera possible quand un administrateur l'aura activé.",
    "auth.account.error.sessionLost":
      "Votre session n'est plus active. Reconnectez-vous, puis recommencez.",
    "auth.account.error.signInAgain": "Se reconnecter",
    "auth.account.error.unavailable":
      "Cette action n'est pas encore disponible sur ce service. Adressez votre demande à un administrateur.",
  },
  en: {
    "auth.account.currentPassword": "Current password",
    "auth.account.cancel": "Cancel",
    "auth.account.export.title": "Export my data",
    "auth.account.export.description":
      "Download a JSON file with your account data: profile, acceptances of the Terms of Use, devices and sign-ins.",
    "auth.account.export.start": "Export my data",
    "auth.account.export.submit": "Download the file",
    "auth.account.export.done": "Your file is ready and its download has started.",
    "auth.account.export.otherServices":
      "This file does not contain the data stored in the following applications. If you use them, request it in each one:",
    "auth.account.export.error":
      "The file could not be retrieved. Check your internet connection, then try again.",
    "auth.account.deletion.title": "Delete my account",
    "auth.account.deletion.intro": "Deletion is permanent. Here is what it means:",
    "auth.account.deletion.consequence.account":
      "your profile, your devices and your sign-in history are erased;",
    "auth.account.deletion.consequence.access":
      "you can no longer sign in to the {appName} services with this account;",
    "auth.account.deletion.consequence.services":
      "your data is also erased in the applications that support it. The others will be listed after the deletion;",
    "auth.account.deletion.consequence.backups":
      "a copy may remain in the backups for a limited time.",
    "auth.account.deletion.exportFirst": "To keep a copy of your data, export it first.",
    "auth.account.deletion.start": "Delete my account",
    "auth.account.deletion.continue": "Continue",
    "auth.account.deletion.confirmTitle": "Permanently delete this account?",
    "auth.account.deletion.confirmMessage":
      "Your account and its data will be erased. This cannot be undone.",
    "auth.account.deletion.confirm": "Delete",
    "auth.account.deletion.error":
      "The deletion was refused and your account has been kept. Please try again later.",
    "auth.account.deletion.unconfirmed":
      "We do not know whether the deletion went through. Check your internet connection, wait a minute, then reload this page: if your account still exists, you can start again.",
    "auth.account.deleted.title": "Account deleted",
    "auth.account.deleted.message": "Your account has been deleted and you are signed out.",
    "auth.account.deleted.uncoveredServices":
      "The following applications do not erase data automatically yet. If you have used them, ask their administrator to erase it:",
    "auth.account.error.invalidPassword": "Incorrect password. Check it, then try again.",
    "auth.account.error.tooManyAttempts":
      "Too many attempts. Please wait a few minutes before trying again.",
    "auth.account.error.tooManyAttemptsFor": "Too many attempts. Try again in {minutes} min.",
    "auth.account.error.lastAdmin":
      "You are the last active administrator: your account cannot be deleted and nothing has been erased. Give this role to someone else first, then try again.",
    "auth.account.error.erasureIncomplete":
      "An application did not confirm that your data was erased. Your account has been kept, but some of your data may have been erased in other applications. Try again in a few minutes.",
    "auth.account.error.pending":
      "Your account is awaiting approval. This action will be possible once an administrator has activated it.",
    "auth.account.error.sessionLost":
      "Your session is no longer active. Sign in again, then start over.",
    "auth.account.error.signInAgain": "Sign in again",
    "auth.account.error.unavailable":
      "This action is not available on this service yet. Please send your request to an administrator.",
  },
};
