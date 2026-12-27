export interface ScenarioStep {
  prompt: string;
  callerLine: string;
  options: Array<{
    id: string;
    label: string;
    safe: boolean;
    feedback: string;
  }>;
}

export interface ScamScenario {
  id: string;
  title: string;
  tactic: string;
  duration: string;
  summary: string;
  redFlags: string[];
  steps: ScenarioStep[];
}

export const SCAM_SCENARIOS: ScamScenario[] = [
  {
    id: 'customs-parcel',
    title: 'Fake Customs & Narcotics Parcel',
    tactic: 'Authority Impersonation',
    duration: '2 min drill',
    summary:
      'A caller claims a courier package sent under your Aadhaar contains illegal drugs and transfers you to a fake crime branch officer.',
    redFlags: [
      'Unsolicited call claiming a seized international parcel',
      'Threats involving MDMA, passports, or money laundering',
      'Immediate transfer to a "police officer" on the same call',
    ],
    steps: [
      {
        prompt: 'The caller says a seized FedEx parcel in Mumbai is linked to your ID and demands you press 9 to speak with Customs.',
        callerLine:
          '"Your Aadhaar number is linked to an illegal parcel intercepted by Customs. Stay on the line or an arrest warrant will be issued within two hours."',
        options: [
          {
            id: 'a',
            label: 'Confirm your Aadhaar number to prove innocence',
            safe: false,
            feedback:
              'Never read out Aadhaar, PAN, or bank details to unsolicited callers. Scammers use partial info to escalate fear.',
          },
          {
            id: 'b',
            label: 'Disconnect immediately and alert a family member',
            safe: true,
            feedback:
              'Correct. Real courier companies and customs do not threaten arrest over automated IVR calls.',
          },
          {
            id: 'c',
            label: 'Press 9 to clarify with the transferred officer',
            safe: false,
            feedback:
              'Pressing 9 routes you directly into a staged "fake police station" script designed to isolate you.',
          },
        ],
      },
      {
        prompt: 'They send a PDF "Seizure Notice" over WhatsApp and warn you not to tell anyone at home.',
        callerLine:
          '"This is a confidential Supreme Court investigation. Do not hang up or notify your family, or they will be booked as co-conspirators."',
        options: [
          {
            id: 'a',
            label: 'Break silence — call Family Guard or 1930 Cyber Crime',
            safe: true,
            feedback:
              'Correct. Forced secrecy is the single clearest indicator of a digital arrest scam. Always bring in a trusted person or call 1930.',
          },
          {
            id: 'b',
            label: 'Stay alone in a closed room to cooperate quietly',
            safe: false,
            feedback:
              'Isolation lets scammers control your judgment. Courts and police never prohibit contacting family or legal counsel.',
          },
        ],
      },
    ],
  },
  {
    id: 'video-digital-arrest',
    title: 'Video-Call "Digital Arrest" Interrogation',
    tactic: 'Isolation & Coercion',
    duration: '2 min drill',
    summary:
      'Uniformed impersonators call over Skype or WhatsApp video with a staged police backdrop and order you to remain visible on camera.',
    redFlags: [
      'Demands to download Skype or keep a video call open for hours',
      'Fake police station background and blurry official badges',
      'Claiming you are under "online arrest" or "digital house arrest"',
    ],
    steps: [
      {
        prompt: 'A person in a police uniform appears on video call holding a stamped document.',
        callerLine:
          '"You are now placed under digital arrest. Keep your camera facing you at all times and lock your door until our clearance completes."',
        options: [
          {
            id: 'a',
            label: 'Recognize that "digital arrest" does not exist in law and hang up',
            safe: true,
            feedback:
              'Correct. Law enforcement in India and worldwide never arrest or interrogate citizens via Skype or WhatsApp video.',
          },
          {
            id: 'b',
            label: 'Keep the camera on to show cooperation',
            safe: false,
            feedback:
              'Staying on camera allows scammers to record you and pressure you into transferring savings.',
          },
        ],
      },
      {
        prompt: 'After you hang up, they spam repeat calls from unknown international numbers.',
        callerLine:
          '"Disconnecting is obstruction of justice. Rejoin within 5 minutes or local police will raid your house."',
        options: [
          {
            id: 'a',
            label: 'Block the number, save screenshots, and dial local police (112) if worried',
            safe: true,
            feedback:
              'Correct. Calling official dispatch numbers independently immediately exposes spoofed threats.',
          },
          {
            id: 'b',
            label: 'Rejoin the video call briefly to ask for mercy',
            safe: false,
            feedback:
              'Re-engaging extends the intimidation loop. Block, preserve evidence, and verify through official channels.',
          },
        ],
      },
    ],
  },
  {
    id: 'safe-account-transfer',
    title: 'RBI "Safe Account" Fund Verification',
    tactic: 'Financial Extortion',
    duration: '2 min drill',
    summary:
      'Fraudsters demand you transfer savings or break fixed deposits into a supposed "RBI verification account" claiming funds will be returned.',
    redFlags: [
      'Requests to move money for "source of funds verification"',
      'Mentions of a "Supreme Court escrow" or "RBI safe account"',
      'Urgent bank-branch visit coaching with fake excuses',
    ],
    steps: [
      {
        prompt: 'The caller instructs you to transfer your balance to a temporary government audit account.',
        callerLine:
          '"To clear your name from money laundering, transfer ₹2,50,000 to our RBI safe verification account. It will be refunded in 45 minutes."',
        options: [
          {
            id: 'a',
            label: 'Transfer a smaller amount first to test if it is real',
            safe: false,
            feedback:
              'Even a small transfer goes straight to mule accounts and confirms you can be pressured to send more.',
          },
          {
            id: 'b',
            label: 'Refuse completely — RBI never holds individual verification deposits',
            safe: true,
            feedback:
              'Correct. No court, bank regulator, or police agency ever asks citizens to transfer money to prove innocence.',
          },
        ],
      },
      {
        prompt: 'If a transfer was already initiated in panic, what is your fastest first step?',
        callerLine: 'Time window: Minutes matter to freeze beneficiary accounts.',
        options: [
          {
            id: 'a',
            label: 'Call 1930 Cyber Crime Helpline and your bank fraud desk immediately',
            safe: true,
            feedback:
              'Correct. Reporting within the golden hour via 1930 and cybercrime.gov.in maximizes fund freeze recovery.',
          },
          {
            id: 'b',
            label: 'Wait 24 hours to see if the promised refund arrives',
            safe: false,
            feedback:
              'Waiting allows scammers to layer and withdraw funds rapidly. Report immediately through 1930.',
          },
        ],
      },
    ],
  },
  {
    id: 'aadhaar-sim-block',
    title: 'SIM Card Block & Identity Theft Alert',
    tactic: 'Urgency & Fear',
    duration: '1 min drill',
    summary:
      'An automated message warns that your mobile number will be deactivated in two hours because of abusive messages linked to your ID.',
    redFlags: [
      'Two-hour countdown threat to disconnect your SIM',
      'Claims of an FIR filed in another state',
      'Asking for OTP or remote-access apps like AnyDesk',
    ],
    steps: [
      {
        prompt: 'An automated voice warns your SIM will be suspended for illegal advertising.',
        callerLine:
          '"Your mobile connection will be permanently disconnected in 2 hours due to an active complaint in Delhi. Press 1 for verification."',
        options: [
          {
            id: 'a',
            label: 'Hang up and check directly with your telecom provider app or store',
            safe: true,
            feedback:
              'Correct. Telecom operators send official notices and never transfer you to police officers over automated calls.',
          },
          {
            id: 'b',
            label: 'Install the requested verification app to stop the disconnection',
            safe: false,
            feedback:
              'Remote-access apps hand full control of your phone, banking apps, and OTP messages to attackers.',
          },
        ],
      },
    ],
  },
];
