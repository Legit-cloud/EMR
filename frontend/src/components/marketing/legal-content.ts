/*
 * The wording of the public data protection and privacy statement. Plain legal text only:
 * no technical detail about how the system is built. A token like [[website]] becomes that
 * section's number when the page is drawn. Counsel and the data protection lead
 * must approve any change (docs/signoff/data-protection.md).
 */

export type Clause = string | { list: string[] };

export type Table = {
  caption: string;
  columns: string[];
  rows: string[][];
};

export type LegalSection = {
  id: string;
  title: string;
  clauses: Clause[];
  table?: Table;
};

export const VERSION = "Version 1.0";
export const EFFECTIVE = "21 December 2026";

export const IN_BRIEF = [
  {
    title: "Your hospital is in charge of your information",
    body: "The hospital decides why and how your information is used. We process it only on the hospital's behalf and on its written instructions.",
  },
  {
    title: "Health information is treated as sensitive",
    body: "It is shared only with people who need it for your care, and only as the law allows.",
  },
  {
    title: "You have rights, and a way to use them",
    body: "You may ask to see, correct, restrict or move your information, and to object to its use, and you may complain to the regulator.",
  },
  {
    title: "We do not sell personal data",
    body: "Personal data is never sold, rented or used for advertising.",
  },
];

export const SECTIONS: LegalSection[] = [
  {
    id: "introduction",
    title: "Introduction and who is responsible",
    clauses: [
      "This Statement explains how personal data, including health information, is processed through the EMR platform (the Platform), and the rights of the people the data is about. It is made under the Nigeria Data Protection Act 2023 (the Act) and any regulations and guidance issued under it.",
      "Each hospital or clinic that uses the Platform (the Hospital) decides why and how the personal data of its patients and staff is processed. For that data the Hospital is the data controller.",
      "The provider of the Platform (we, us) acts as a data processor for the Hospital. We process that personal data only on the Hospital's documented instructions, under a written agreement, and for the purpose of providing the Platform.",
      "We act as a data controller only for the limited personal data of people who visit our website, ask about the Platform or open an account for a Hospital, as described in section [[website]].",
      "Where this Statement refers to a Hospital's own privacy notice, that notice sets out the Hospital's specific details, including the name of its data protection officer.",
    ],
  },
  {
    id: "definitions",
    title: "Definitions",
    clauses: [
      "In this Statement:",
      {
        list: [
          "personal data means any information relating to an identified or identifiable person (a data subject);",
          "sensitive personal data means personal data of a kind that the Act gives additional protection, including information about a person's health;",
          "processing means any operation performed on personal data, including collecting, recording, storing, using, disclosing and erasing it;",
          "data controller means the person who decides the purposes and means of processing;",
          "data processor means a person who processes personal data on behalf of a controller;",
          "the Commission means the Nigeria Data Protection Commission.",
        ],
      },
    ],
  },
  {
    id: "scope",
    title: "Scope",
    clauses: [
      "This Statement applies to the personal data of patients, prospective patients, and the relatives and representatives of patients; of the staff and contractors of a Hospital; and of visitors to our website and people who open accounts.",
      "It applies to all processing through the Platform, whether on a computer, a tablet or any other device.",
    ],
  },
  {
    id: "principles",
    title: "Principles we follow",
    clauses: [
      "Personal data is processed in line with the principles in the Act. It must be:",
      {
        list: [
          "processed fairly, lawfully and transparently;",
          "collected for specified, explicit and legitimate purposes, and not used in a way that is incompatible with them;",
          "adequate, relevant and limited to what is necessary;",
          "accurate and, where necessary, kept up to date;",
          "kept for no longer than is necessary for the purpose;",
          "processed in a manner that ensures appropriate security and confidentiality.",
        ],
      },
      "The controller is accountable for compliance with these principles and must be able to demonstrate it. We assist each Hospital in doing so.",
    ],
  },
  {
    id: "data-we-process",
    title: "Personal data processed",
    clauses: [
      "Depending on the Hospital's use of the Platform, the following categories of personal data may be processed:",
      {
        list: [
          "identity and contact details, such as name, date of birth, sex, address, telephone number, email address and national identification number (where provided);",
          "the Hospital's own patient number and the record number generated by the Platform;",
          "health information, such as vital signs, allergies, diagnoses, consultation notes, prescriptions, test and scan requests and results, admissions and discharge details;",
          "membership and cover information for a health maintenance organisation or the National Health Insurance Scheme, and information about claims;",
          "appointment, visit and billing information, and the reference of a payment, but not card numbers;",
          "details of a patient's portal account and of requests made about their personal data;",
          "details of staff, such as professional licence numbers, shifts, leave and roles;",
          "records of who has accessed or changed information, and when.",
        ],
      },
      "Personal data is obtained from the data subject, from the Hospital's staff acting in the course of care, from a person acting for the data subject, and from insurers or payers where relevant.",
    ],
  },
  {
    id: "lawful-bases",
    title: "Purposes and lawful bases",
    clauses: [
      "Personal data is processed only where a lawful basis under the Act applies. A Hospital treats a patient because it provides health care. The provision of care does not depend on the patient completing a consent form, and we do not present consent as the basis for it.",
      "Where a purpose genuinely requires consent, such as research that is not part of care, consent will be requested separately, will be freely given, specific and informed, will be recorded, and may be withdrawn at any time without affecting the lawfulness of earlier processing.",
    ],
    table: {
      caption: "Purposes of processing and the lawful basis for each",
      columns: ["Purpose", "Examples", "Lawful basis"],
      rows: [
        [
          "Providing health care",
          "Registration, consultations, prescribing, tests, admissions",
          "Provision of health care by a health professional or person under a duty of confidentiality; protection of vital interests in an emergency",
        ],
        [
          "Billing and claims",
          "Invoices, payments, claims to insurers and payers",
          "Performance of a contract; legitimate interest in being paid for care",
        ],
        [
          "Legal and regulatory duties",
          "Keeping records, responding to lawful requests of courts and authorities",
          "Compliance with a legal obligation",
        ],
        [
          "Security and prevention of misuse",
          "Keeping records of access, investigating incidents",
          "Legitimate interest; compliance with a legal obligation",
        ],
        [
          "Reminders",
          "Email reminders about appointments and bills",
          "Legitimate interest. A patient may opt out at any time.",
        ],
        [
          "Research or other optional uses",
          "Any use that is not part of care",
          "Consent, requested separately",
        ],
      ],
    },
  },
  {
    id: "sensitive-data",
    title: "Health information",
    clauses: [
      "Health information is sensitive personal data. It is processed only where the Act permits, in particular for the purposes of preventive or occupational medicine, medical diagnosis, the provision of care or treatment, and the management of health services.",
      "It is processed by, or under the responsibility of, a health professional or another person who owes a duty of confidentiality equivalent to that of a health professional.",
      "Access within a Hospital is limited by role. A person may see only the information that their duties require. Some information is closed even to people with wide administrative authority, for example the content of consultation notes, which may be opened only by a doctor responsible for the patient.",
      "Access outside a person's usual scope is permitted only in an emergency, on a stated reason, for a limited time and for viewing only. Each such access is recorded and reviewed by the Hospital's compliance officer.",
    ],
  },
  {
    id: "sharing",
    title: "Who may receive personal data",
    clauses: [
      "Personal data is disclosed only where necessary, to:",
      {
        list: [
          "the Hospital's own staff who are involved in the patient's care or in the administration of the Hospital, within the limits in section [[sensitive-data]];",
          "health maintenance organisations, the National Health Insurance Scheme and other payers, for approvals and claims relating to the patient's care;",
          "payment service providers, which confirm payments. Card details are handled by the provider and are not held on the Platform;",
          "service providers who help us deliver the Platform, such as email delivery and secure storage, under written agreements that require them to protect the data and to use it only on our instructions;",
          "courts, regulators and public authorities, where required by law.",
        ],
      },
      "We do not sell personal data, and we do not use it for advertising or for building profiles for any purpose unrelated to care and the running of the Hospital.",
      "Notification emails contain no clinical information. They tell the recipient that something is waiting, and the content is read after signing in.",
    ],
  },
  {
    id: "transfers",
    title: "Transfers outside Nigeria",
    clauses: [
      "Personal data is transferred outside Nigeria only where the Act allows, for example where the destination provides an adequate level of protection, or where appropriate safeguards or another lawful ground for the transfer apply.",
      "The place where a Hospital's data is stored, and any transfer outside Nigeria, is agreed with the Hospital in writing, and recorded in the agreement between us.",
    ],
  },
  {
    id: "retention",
    title: "Retention",
    clauses: [
      "Personal data is kept only for as long as necessary for the purposes for which it is processed and for any period that the law requires. The periods below are the standard periods. The Hospital may set a longer period where the law requires.",
      "Nothing is deleted automatically. When a record reaches the end of its period, it is first reviewed by the Hospital's compliance officer, and its removal is itself recorded.",
      "A clinical record is never deleted by an ordinary user. A mistaken entry is marked as an error and removed from the active record, and its history is kept so that the record remains reliable.",
    ],
    table: {
      caption: "Standard retention periods",
      columns: ["Record", "Standard period"],
      rows: [
        ["Medical records of adults", "Ten (10) years after the last contact with the patient"],
        [
          "Medical records of children",
          "A longer period, as the law and the Hospital's policy require",
        ],
        ["Billing and accounting records", "As tax and accounting law requires"],
        ["Records of access to information", "For as long as the records they describe are kept"],
        ["Patient portal account", "While the account is active"],
      ],
    },
  },
  {
    id: "rights",
    title: "Rights of data subjects",
    clauses: [
      "Under the Act, every data subject has the following rights, which they may exercise free of charge:",
    ],
    table: {
      caption: "Rights of data subjects",
      columns: ["Right", "What it means"],
      rows: [
        ["To be informed", "To know who is processing their personal data, why, and for how long."],
        [
          "Of access",
          "To obtain confirmation of whether their personal data is processed, and a copy of it.",
        ],
        ["To rectification", "To have inaccurate or incomplete personal data corrected."],
        [
          "To erasure",
          "To ask for personal data to be deleted where there is no lawful reason to keep it. A medical record that must be kept under the law or within its retention period cannot be erased, and the reason will be given.",
        ],
        ["To restriction", "To ask that processing is limited while a concern is examined."],
        [
          "To object",
          "To object to processing based on legitimate interest, and to any use of their data for direct marketing.",
        ],
        [
          "To portability",
          "To receive their personal data in a structured, commonly used form, and to have it sent to another controller where possible.",
        ],
        ["To withdraw consent", "Where processing relies on consent, to withdraw it at any time."],
        [
          "Relating to automated decisions",
          "Not to be subject to a decision based solely on automated processing that has a legal or similarly significant effect. The Platform does not take such decisions. Safety alerts, such as for allergies, are for a health professional to assess.",
        ],
      ],
    },
  },
  {
    id: "exercising-rights",
    title: "How to exercise your rights",
    clauses: [
      "A patient may make a request through the patient portal, or in writing to the Hospital. A request about a Hospital's records is answered by the Hospital as controller. We assist the Hospital to respond.",
      "The Hospital will confirm the identity of the person making the request before releasing personal data.",
      "A request will be answered within thirty (30) days of receipt, or any other period that the law requires. Where a request is refused in whole or in part, the written answer will give the reasons.",
      "A copy of a full medical record is released by the Hospital through a secure route and not as an email attachment.",
      "A data subject who is not satisfied with the answer, or who believes their personal data has been processed unlawfully, may complain to the Nigeria Data Protection Commission, or seek any other remedy that the law provides.",
    ],
  },
  {
    id: "security",
    title: "Safeguards and confidentiality",
    clauses: [
      "We apply appropriate technical and organisational measures to protect personal data against unauthorised or unlawful processing and against accidental loss, destruction or damage. These measures take account of the nature of health information and the risks to data subjects.",
      "In general terms, the measures include:",
      {
        list: [
          "verifying the identity of every person who uses the Platform;",
          "limiting each person's access to what their role requires;",
          "keeping each Hospital's information separate from every other Hospital's;",
          "keeping a permanent record of access to and changes of personal data, which cannot be altered;",
          "binding everyone who handles personal data to a duty of confidentiality;",
          "reviewing the measures regularly and after any incident.",
        ],
      },
      "We carry out data protection impact assessments for processing that is likely to result in a high risk to data subjects, and we keep a record of processing activities.",
    ],
  },
  {
    id: "website",
    title: "Visitors to our website and account holders",
    clauses: [
      "For the people who visit our website, contact us or open an account for a Hospital, we are the data controller. We process their name, work email address, organisation, role and the content of their messages, in order to respond, to set up and manage the account, to provide the Platform and to meet our legal duties.",
      "Our website uses only the cookies that are strictly necessary to keep a person signed in. We do not use cookies for advertising or for tracking people across other websites.",
      "This section does not apply to patient or staff data held within a Hospital's account. That data is the Hospital's, and the rest of this Statement applies to it.",
    ],
  },
  {
    id: "children",
    title: "Children and persons unable to act for themselves",
    clauses: [
      "The personal data of a child, or of a person who lacks the capacity to act for themselves, is processed with particular care. Requests and permissions are given by a parent, guardian or other lawful representative, as the law requires, and the Hospital is responsible for confirming their authority.",
    ],
  },
  {
    id: "breaches",
    title: "Personal data breaches",
    clauses: [
      "A personal data breach is a breach of security that leads to the accidental or unlawful destruction, loss, alteration, disclosure of, or access to, personal data.",
      "We will tell the affected Hospital without undue delay after becoming aware of a breach affecting its data, with the information it needs to assess the matter.",
      "The Hospital, as controller, decides whether the Commission and the affected data subjects must be notified. Where the Act requires it, the Commission is to be notified within seventy-two (72) hours of becoming aware of a breach that is likely to risk the rights and freedoms of data subjects, and the data subjects are to be told without undue delay where the risk is high.",
      "We keep a written record of every breach, its effects and the steps taken.",
    ],
  },
  {
    id: "responsibilities",
    title: "Responsibilities of the Hospital",
    clauses: [
      "Each Hospital, as the data controller, is responsible for:",
      {
        list: [
          "deciding the purposes of processing and the lawful basis for each, and giving patients and staff its own privacy notice;",
          "appointing a data protection officer where the Act requires, and registering with the Commission where required;",
          "giving each person only the access that their duties need, and removing access promptly when a person leaves;",
          "setting retention periods in line with the law and its own policy;",
          "responding to requests from data subjects within the time allowed;",
          "deciding whether a breach is notifiable, and notifying as the law requires;",
          "training its staff in confidentiality and the protection of personal data.",
        ],
      },
    ],
  },
  {
    id: "changes",
    title: "Changes to this Statement",
    clauses: [
      "We may update this Statement from time to time to reflect changes in the law or in the Platform. The date at the top shows when it last changed. Where a change materially affects the rights of data subjects, we will tell each Hospital before it takes effect.",
    ],
  },
  {
    id: "law",
    title: "Governing law",
    clauses: [
      "This Statement is governed by the laws of the Federal Republic of Nigeria, including the Nigeria Data Protection Act 2023.",
    ],
  },
  {
    id: "contact",
    title: "Contact",
    clauses: [
      "Questions about this Statement, and requests about personal data held by a Hospital, should be sent to that Hospital's data protection officer, using the details in the Hospital's privacy notice.",
      "Questions about this Statement itself, or about our own processing described in section [[website]], may be sent to us at the address below.",
    ],
  },
];
