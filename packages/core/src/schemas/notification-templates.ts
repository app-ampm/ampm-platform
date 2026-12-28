import { z } from "zod";

import { CLIENT_NOTICE_TEMPLATES } from "./client-notice-emails";
import { GUEST_MESSAGE_TEMPLATES } from "./guest-message-templates";
import { CHAT_PUSH, DEMO_CONTACT_PUSH, PUSH_ONLY_TEMPLATES } from "./push-templates";
import { STAFF_NOTICE_TEMPLATES } from "./staff-notices";

/**
 * Per-channel content for one notification template; `{{var}}` placeholders are filled at delivery.
 * Only the channels the service renders through the adapter are modelled; in-app is rendered by the
 * client from the templateKey and entity, so it has no block here.
 */
export const notificationTemplate = z.object({
  email: z.object({ subject: z.string(), html: z.string(), text: z.string() }).optional(),
  sms: z.object({ text: z.string() }).optional(),
  whatsapp: z
    .object({
      providerTemplateId: z.string(),
      params: z.array(z.string()),
      /** The code on the button that copies it: only the templates Meta calls authentication have one (D-442). */
      copyCode: z.string().optional(),
    })
    .optional(),
  push: z.object({ title: z.string(), body: z.string() }).optional(),
});
export type NotificationTemplate = z.infer<typeof notificationTemplate>;

/**
 * Notification templates by `templateKey` (e.g. `staff.invite`); editable configuration (api.md).
 * English-only for now; a locale dimension is deferred (sprint-5 brief 5.2) — add a per-locale layer
 * when a second locale lands.
 */
export const notificationTemplates = z.record(z.string(), notificationTemplate);
export type NotificationTemplates = z.infer<typeof notificationTemplates>;

/** The template of the one-time codes, by every way they travel. */
export const CODE_TEMPLATE = "auth.client_otp";

/**
 * The code's baseline templates (configuration `notification.templates`): a `configurations` row of the
 * same key replaces them. Moved out of config.ts unchanged when the registry outgrew its file (D-232).
 */
export const DEFAULT_NOTIFICATION_TEMPLATES: NotificationTemplates = {
  // The in-app notices that are also pushed to a phone (D-245).
  ...PUSH_ONLY_TEMPLATES,
  // The clients' own among them, which also go by email (D-250).
  ...CLIENT_NOTICE_TEMPLATES,
  // And the team's (D-253).
  ...STAFF_NOTICE_TEMPLATES,
  // What a wedding's guests are sent (D-372).
  ...GUEST_MESSAGE_TEMPLATES,
  "staff.invite": {
    email: {
      subject: "Your AMPM invitation",
      html: '<p>Hi {{name}},</p>\n<p>You have been invited to join the AMPM team. <a href="{{activationUrl}}">Activate your account</a> to get started.</p>\n<p>This invitation expires in 2 days.</p>',
      text: "Hi {{name}},\n\nYou have been invited to join the AMPM team. Activate your account:\n{{activationUrl}}\n\nThis invitation expires in 2 days.",
    },
  },
  "client.invite": {
    email: {
      subject: "Your AMPM wedding portal invitation",
      html: '<p>Hi {{name}},</p>\n<p>You have been invited to your wedding portal on AMPM. <a href="{{activationUrl}}">Activate your account</a> to view your plans.</p>\n<p>This invitation expires in 7 days.</p>',
      text: "Hi {{name}},\n\nYou have been invited to your wedding portal on AMPM. Activate your account:\n{{activationUrl}}\n\nThis invitation expires in 7 days.",
    },
  },
  // Sales opened a lead's demo (Flow 1's demo invitation, D-250), to the lead's own email. It names no address: it
  // says to use the one given to AMPM. Someone who asked on the website is in the demo already, and gets the next one.
  "crm.demo_granted": {
    email: {
      subject: "Your AMPM demo is ready",
      html: '<p>Hi {{name}},</p>\n<p>AMPM has opened your demo: real wedding hotels with indicative prices, which you can save and compare.</p>\n<p><a href="{{link}}">Open the demo</a> and sign in with the mobile number or email you gave AMPM. There is no password: we send you a code.</p>',
      text: "Hi {{name}},\n\nAMPM has opened your demo: real wedding hotels with indicative prices, which you can save and compare.\n\nOpen the demo and sign in with the mobile number or email you gave AMPM. There is no password: we send you a code.\n{{link}}",
    },
  },
  // Someone opened their own demo on the website with a code sent to this email (D-442): how to come back to it.
  "crm.demo_welcome": {
    email: {
      subject: "Your AMPM demo is open",
      html: '<p>Hi {{name}},</p>\n<p>Your demo is open: real wedding hotels with indicative prices, which you can save and compare. Look around for as long as you like.</p>\n<p>To come back, <a href="{{link}}">open the demo</a> and sign in with this email address. There is no password: we send you a code.</p>\n<p>Someone from AMPM will be in touch to talk about your wedding.</p>',
      text: "Hi {{name}},\n\nYour demo is open: real wedding hotels with indicative prices, which you can save and compare. Look around for as long as you like.\n\nTo come back, open the demo and sign in with this email address. There is no password: we send you a code.\n{{link}}\n\nSomeone from AMPM will be in touch to talk about your wedding.",
    },
  },
  // A client account suspended or restored by SA or FA (Flow 12, D-215), to its logins, who cannot sign
  // in to read an in-app notice: by WhatsApp to one who opted in once it can go (D-244), else by email.
  // No reason and no amount: those stay internal.
  "client_account.suspended": {
    email: {
      subject: "Your AMPM account is paused",
      html: "<p>Hi {{name}},</p>\n<p>Your AMPM account has been paused, so you can't sign in to the app for now. Your saved hotels, enquiries and records are kept.</p>\n<p>Please reply to this email or contact your AMPM relationship manager to restore it.</p>",
      text: "Hi {{name}},\n\nYour AMPM account has been paused, so you can't sign in to the app for now. Your saved hotels, enquiries and records are kept.\n\nPlease reply to this email or contact your AMPM relationship manager to restore it.",
    },
    // The WhatsApp version (D-244), sent instead of the email to a client who opted in once a provider
    // is live and the template is approved under this name; its wording is in
    // docs/engineering/whatsapp-templates.md, in {{1}}… order.
    whatsapp: { providerTemplateId: "ampm_account_paused", params: ["{{name}}"] },
  },
  "client_account.reinstated": {
    email: {
      subject: "Your AMPM account is active again",
      html: "<p>Hi {{name}},</p>\n<p>Your AMPM account is active again. You can sign in to the app with a code we send you.</p>",
      text: "Hi {{name}},\n\nYour AMPM account is active again. You can sign in to the app with a code we send you.",
    },
    whatsapp: { providerTemplateId: "ampm_account_active", params: ["{{name}}"] },
  },
  // AMPM replied in live chat while no app of the account was open (W4 slice 4c, D-222). Who replied
  // and the conversation's subject, never the message: the app shows it after sign-in. By WhatsApp or
  // email, as the account notices above (D-244).
  "chat.message": {
    email: {
      subject: "AMPM replied: {{subject}}",
      html: '<p>Hi {{name}},</p>\n<p>{{sender}} from AMPM replied in your conversation "{{subject}}".</p>\n<p><a href="{{conversationUrl}}">Open the conversation</a> to read it and reply.</p>',
      text: 'Hi {{name}},\n\n{{sender}} from AMPM replied in your conversation "{{subject}}".\n\nOpen the conversation to read it and reply:\n{{conversationUrl}}',
    },
    whatsapp: {
      providerTemplateId: "ampm_chat_reply",
      params: ["{{name}}", "{{sender}}", "{{subject}}", "{{conversationUrl}}"],
    },
    push: CHAT_PUSH,
  },
  "auth.password_reset": {
    email: {
      subject: "Reset your AMPM password",
      html: '<p>Hi {{name}},</p>\n<p>Someone asked to reset the password of your AMPM account. <a href="{{resetUrl}}">Choose a new password</a>.</p>\n<p>The link works once and expires in 60 minutes. If you did not ask for this, ignore this email: your password stays the same.</p>',
      text: "Hi {{name}},\n\nSomeone asked to reset the password of your AMPM account. Choose a new password:\n{{resetUrl}}\n\nThe link works once and expires in 60 minutes. If you did not ask for this, ignore this email: your password stays the same.",
    },
  },
  // The link above was used (D-274), so whoever owns the account hears of a password they didn't set.
  "auth.password_changed": {
    email: {
      subject: "Your AMPM password has changed",
      html: "<p>Hi {{name}},</p>\n<p>The password of your AMPM account was changed on {{when}}, and we've signed you out everywhere. Your sign-in code stays the same.</p>\n<p>If this was you, there is nothing to do. If it was not, tell the Super Admin straight away.</p>",
      text: "Hi {{name}},\n\nThe password of your AMPM account was changed on {{when}}, and we've signed you out everywhere. Your sign-in code stays the same.\n\nIf this was you, there is nothing to do. If it was not, tell the Super Admin straight away.",
    },
  },
  // A sign-in from a device the account has not used before (D-232, AC-17.8). {{advice}} says what to do
  // if it was not them: staff reset their password, clients contact AMPM.
  "auth.new_device": {
    email: {
      subject: "New sign-in to your AMPM account",
      html: "<p>Hi {{name}},</p>\n<p>Your AMPM account was signed in to from a device it has not been used on before: {{device}}, on {{when}}.</p>\n<p>If this was you, there is nothing to do. If it was not, {{advice}}</p>",
      text: "Hi {{name}},\n\nYour AMPM account was signed in to from a device it has not been used on before: {{device}}, on {{when}}.\n\nIf this was you, there is nothing to do. If it was not, {{advice}}",
    },
  },
  // AMPM corrected the email a colleague signs in with (D-267), to the new address.
  "auth.email_changed": {
    email: {
      subject: "Your AMPM sign-in email has changed",
      html: "<p>Hi {{name}},</p>\n<p>You now sign in to AMPM with this email address. Your password and your sign-in code stay the same.</p>\n<p>We've signed you out everywhere, so please sign in again. If you did not expect this, tell your AMPM administrator.</p>",
      text: "Hi {{name}},\n\nYou now sign in to AMPM with this email address. Your password and your sign-in code stay the same.\n\nWe've signed you out everywhere, so please sign in again. If you did not expect this, tell your AMPM administrator.",
    },
  },
  // The worker's disk check (D-177), to the Super Admin and the Hotel team, in-app and by email. The
  // figures are GiB, as people say GB. Its recovery notice is in-app only, so it has no block here.
  "system.disk_low": {
    email: {
      subject: "AMPM server disk space is low",
      html: "<p>The AMPM server has {{freeGb}} GB of disk free, below the {{warnGb}} GB warning level.</p>\n<p>Below the {{floorGb}} GB floor, new hotel-form uploads are refused until space is freed.</p>",
      text: "The AMPM server has {{freeGb}} GB of disk free, below the {{warnGb}} GB warning level.\n\nBelow the {{floorGb}} GB floor, new hotel-form uploads are refused until space is freed.",
    },
  },
  "system.disk_critical": {
    email: {
      subject: "AMPM server disk space is below the floor",
      html: "<p>The AMPM server has {{freeGb}} GB of disk free, below the {{floorGb}} GB floor: new hotel-form uploads are refused until space is freed.</p>",
      text: "The AMPM server has {{freeGb}} GB of disk free, below the {{floorGb}} GB floor: new hotel-form uploads are refused until space is freed.",
    },
  },
  // The hotel form's staff notices (D-190 §4), to the active Super Admin and Hotel team staff, in-app
  // and by email: a submit and a correction request. They carry the reference, the catalogue's hotel
  // name or the staff label, and a link into the app; never text a hotel typed, so a correction is read
  // only in the app. `system.hotel_form_withdrawal` goes in-app only, so it has no block here. They sit
  // outside the `hotel_form.` family, whose send gate is for messages to a hotel.
  // A demo prospect asked to talk (DM-01, D-206), to the lead's owner (or every Sales Manager when it
  // has none), in-app and by email: the lead's name, what was asked and a link to the lead. Never the
  // prospect's own words, which are read on the lead's timeline in the app.
  "crm.demo_contact": {
    email: {
      subject: "{{leadName}} asked {{ask}} from the AMPM demo",
      html: '<p>{{leadName}} asked {{ask}} from the AMPM demo.</p>\n<p><a href="{{link}}">Open the lead in the AMPM app</a></p>',
      text: "{{leadName}} asked {{ask}} from the AMPM demo.\n\nOpen the lead in the AMPM app: {{link}}",
    },
    push: DEMO_CONTACT_PUSH,
  },
  "system.hotel_form_submitted": {
    email: {
      subject: "Hotel information form submitted: {{reference}}",
      html: '<p>{{hotelName}} submitted its hotel information form (request {{reference}}).</p>\n<p><a href="{{link}}">Review it in the AMPM app</a></p>',
      text: "{{hotelName}} submitted its hotel information form (request {{reference}}).\n\nReview it in the AMPM app: {{link}}",
    },
  },
  "system.hotel_form_correction": {
    email: {
      subject: "Correction requested on {{reference}}",
      html: '<p>Someone at {{hotelName}} asked for a correction to its submitted hotel information form (request {{reference}}).</p>\n<p><a href="{{link}}">Read it in the AMPM app</a></p>',
      text: "Someone at {{hotelName}} asked for a correction to its submitted hotel information form (request {{reference}}).\n\nRead it in the AMPM app: {{link}}",
    },
  },
  // The hotel form's daily digest (Slice 14, D-201; plan §4.10), to the active Super Admin and Hotel
  // team staff, in-app and by email: the last day's request events counted, and where requests stand.
  // Figures only, never a hotel's name or anything a hotel typed. Sent only on a day with something in it.
  "system.hotel_form_digest": {
    email: {
      subject: "Hotel information form: the day in brief",
      html: '<p>In the last day: {{created}} requests created, {{codes}} codes requested, {{submitted}} forms submitted, {{changesRequested}} sent back for changes, {{merged}} applied to the catalogue, {{reminders}} reminders sent, {{corrections}} corrections and {{withdrawals}} consent withdrawals or removal requests.</p>\n<p>Now: {{waiting}} waiting for review, {{inReview}} in review, {{expiringSoon}} links expiring within three days.</p>\n<p><a href="{{link}}">Open the requests in the AMPM app</a></p>',
      text: "In the last day: {{created}} requests created, {{codes}} codes requested, {{submitted}} forms submitted, {{changesRequested}} sent back for changes, {{merged}} applied to the catalogue, {{reminders}} reminders sent, {{corrections}} corrections and {{withdrawals}} consent withdrawals or removal requests.\n\nNow: {{waiting}} waiting for review, {{inReview}} in review, {{expiringSoon}} links expiring within three days.\n\nOpen the requests in the AMPM app: {{link}}",
    },
  },
  // A hotel information request's link (D-188 §5), to the recipient AMPM entered. It carries the
  // reference, the catalogue's hotel name or the staff label, the expiry and the link: never text a
  // hotel typed. The link is a fragment link (`#k=`), so the secret stays out of server logs.
  "hotel_form.link": {
    email: {
      subject: "AMPM hotel information request {{reference}}",
      html: '<p>Hello,</p>\n<p>AMPM is asking for up-to-date information about {{hotelName}} (request {{reference}}). Please fill in the hotel information form through this secure link:</p>\n<p><a href="{{link}}">Open the hotel information form</a></p>\n<p>The link works until {{expiresOn}}. Share it only with your hotel\'s management and the colleagues who help you fill in the form: anyone who has the link can take part.</p>\n<p>If you were not expecting this email, you can ignore it.</p>',
      text: "Hello,\n\nAMPM is asking for up-to-date information about {{hotelName}} (request {{reference}}). Please fill in the hotel information form through this secure link:\n{{link}}\n\nThe link works until {{expiresOn}}. Share it only with your hotel's management and the colleagues who help you fill in the form: anyone who has the link can take part.\n\nIf you were not expecting this email, you can ignore it.",
    },
  },
  // A hotel information request's "changes requested" notice (plan §4.6), to the recipient AMPM
  // entered. It carries the reference and the catalogue's hotel name or the staff label only: no link
  // (the hotel reopens through the link already sent) and never text a hotel typed, so the review's
  // note is read only in the form.
  "hotel_form.changes": {
    email: {
      subject: "Changes requested on your hotel information form ({{reference}})",
      html: "<p>Hello,</p>\n<p>AMPM has reviewed the hotel information form for {{hotelName}} (request {{reference}}) and asks for some changes to it.</p>\n<p>Please open the form again through the secure link we already sent you, read any note we left there, change your answers and submit it again.</p>\n<p>If you were not expecting this email, you can ignore it.</p>",
      text: "Hello,\n\nAMPM has reviewed the hotel information form for {{hotelName}} (request {{reference}}) and asks for some changes to it.\n\nPlease open the form again through the secure link we already sent you, read any note we left there, change your answers and submit it again.\n\nIf you were not expecting this email, you can ignore it.",
    },
  },
  // A hotel information request's reminder (Slice 14, D-201), to the recipient AMPM entered: no code a
  // week after the link was sent, the link three days from expiry, or staff's Remind. It never carries
  // the link, which the hotel may have forwarded: it gives the date the link was sent and asks the hotel
  // to ask AMPM for a new one if it was lost. Reference and hotel name only, never text a hotel typed.
  "hotel_form.reminder": {
    email: {
      subject: "Reminder: AMPM hotel information request {{reference}}",
      html: "<p>Hello,</p>\n<p>On {{sentOn}} AMPM sent a secure link to the hotel information form for {{hotelName}} (request {{reference}}). The link works until {{expiresOn}}.</p>\n<p>Please open the form through that link and submit it before then. If you cannot find the email, reply to this one and AMPM will send a new link: a new link stops every copy of the old one working.</p>\n<p>If you were not expecting this email, you can ignore it.</p>",
      text: "Hello,\n\nOn {{sentOn}} AMPM sent a secure link to the hotel information form for {{hotelName}} (request {{reference}}). The link works until {{expiresOn}}.\n\nPlease open the form through that link and submit it before then. If you cannot find the email, reply to this one and AMPM will send a new link: a new link stops every copy of the old one working.\n\nIf you were not expecting this email, you can ignore it.",
    },
  },
  // The merge's notices (D-198; plan §4.6, §9.3): the thank-you to the address AMPM entered, the
  // notice to a contact whose phone or email the merge changed (at their previous address), and the
  // notice to a person the hotel named as a contact once AMPM adopts their details. Each carries the
  // reference and the hotel's name only, never text a hotel typed, and no link.
  "hotel_form.thanks": {
    email: {
      subject: "Thank you: your hotel information form is accepted ({{reference}})",
      html: "<p>Hello,</p>\n<p>Thank you for completing the hotel information form for {{hotelName}} (request {{reference}}). AMPM has reviewed it and added the details to its records.</p>\n<p>There is nothing more to do. If anything changes, reply to this email.</p>",
      text: "Hello,\n\nThank you for completing the hotel information form for {{hotelName}} (request {{reference}}). AMPM has reviewed it and added the details to its records.\n\nThere is nothing more to do. If anything changes, reply to this email.",
    },
  },
  "hotel_form.contact_changed": {
    email: {
      subject: "Your contact details at {{hotelName}} were updated ({{reference}})",
      html: "<p>Hello,</p>\n<p>AMPM has updated the phone number or email address it holds for you as a contact at {{hotelName}}, from a hotel information form (request {{reference}}).</p>\n<p>If you did not expect this change, reply to this email and AMPM will look into it.</p>",
      text: "Hello,\n\nAMPM has updated the phone number or email address it holds for you as a contact at {{hotelName}}, from a hotel information form (request {{reference}}).\n\nIf you did not expect this change, reply to this email and AMPM will look into it.",
    },
  },
  "hotel_form.named_contact": {
    email: {
      subject: "You were named as a contact for {{hotelName}} ({{reference}})",
      html: "<p>Hello,</p>\n<p>{{hotelName}} named you as its contact for weddings and events in a hotel information form sent to AMPM (request {{reference}}). AMPM keeps your name, role, phone number and email address to contact you about enquiries for the hotel.</p>\n<p>If you object, reply to this email and AMPM will remove your details.</p>",
      text: "Hello,\n\n{{hotelName}} named you as its contact for weddings and events in a hotel information form sent to AMPM (request {{reference}}). AMPM keeps your name, role, phone number and email address to contact you about enquiries for the hotel.\n\nIf you object, reply to this email and AMPM will remove your details.",
    },
  },
  // The one-time code of a client or a demo prospect (D-147), and of whoever asks for the demo on the website (D-442).
  // DLT registers the SMS text with {#var#} in place of {{code}}; the code leads so phones can offer to fill it in. Keep
  // the wording and the registered template equal. Meta writes the WhatsApp message itself: AMPM gives it the code alone.
  [CODE_TEMPLATE]: {
    sms: {
      text: "{{code}} is your AMPM sign-in code. It expires in 5 minutes. Do not share it with anyone. - AMPM",
    },
    whatsapp: {
      providerTemplateId: "ampm_sign_in_code",
      params: ["{{code}}"],
      copyCode: "{{code}}",
    },
    email: {
      subject: "{{code}} is your AMPM code",
      html: "<p>Your AMPM code is</p>\n<p><strong>{{code}}</strong></p>\n<p>It works for 5 minutes. Type it on the AMPM page that asked for it, and don't share it with anyone: AMPM will never ask you for it.</p>\n<p>If you didn't ask for a code, you can ignore this email.</p>",
      text: "Your AMPM code is {{code}}\n\nIt works for 5 minutes. Type it on the AMPM page that asked for it, and don't share it with anyone: AMPM will never ask you for it.\n\nIf you didn't ask for a code, you can ignore this email.",
    },
  },
  // A hotel information form code (D-174, D-189 §2), sent in SMS mode only, to the mobile its person
  // gave; its own DLT template (SMS_HOTEL_FORM_TEMPLATE) registers this text with {#var#} in place of
  // {{code}}. Keep the wording and the registered template equal.
  "hotel_form.code": {
    sms: {
      text: "{{code}} is your AMPM verification code for the hotel information form. It is valid for 5 minutes. Do not share it. -AMPM",
    },
  },
};
