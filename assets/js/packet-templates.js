// Official Natomas Sport Association / Bad Hops Registration Packet Templates & Printable PDF Generator

export const PACKET_SLOTS = [
  {
    key: 'fees_agreement',
    title: 'Player Registration & Team Fees Agreement',
    subtitle: 'Registration dues ($200), monthly schedule ($125/$175), withdrawal & payment policy',
    type: 'esign',
    required: true,
    requiresPlayerSig: false
  },
  {
    key: 'emergency_auth',
    title: 'Participation & Emergency Authorization',
    subtitle: 'Emergency contacts, allergies/medications, assumption of risk & 911 care authorization',
    type: 'esign',
    required: true,
    requiresPlayerSig: false
  },
  {
    key: 'code_of_conduct',
    title: 'Player & Parent Code of Conduct + Photo Choice',
    subtitle: 'Player & parent commitments (requires Player + Parent signatures) & photo/video permission',
    type: 'esign',
    required: true,
    requiresPlayerSig: true
  },
  {
    key: 'safety_ack',
    title: 'Annual Player Safety Acknowledgment (CA §§ 124235/124236)',
    subtitle: 'Concussion, sudden cardiac arrest, heat-illness & CDC Opioid Factsheet receipt (Player + Parent)',
    type: 'esign',
    required: true,
    requiresPlayerSig: true
  },
  {
    key: 'birth_certificate',
    title: 'Birth Certificate / Age Verification',
    subtitle: 'Upload clear photo or PDF of official birth certificate for tournament roster verification',
    type: 'upload',
    required: true
  },
  {
    key: 'sports_physical',
    title: 'Sports Physical / Medical Clearance',
    subtitle: 'Upload physician clearance or medical physical form (PDF or photo)',
    type: 'upload',
    required: false
  }
];

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getAgreementBodyHtml(slotKey) {
  switch (slotKey) {
    case 'fees_agreement':
      return `
        <div class="space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
          <p class="text-slate-300 font-semibold">
            A parent or legal guardian must complete and sign the required forms and submit them to the team manager before the player’s first practice or game.
          </p>

          <div class="p-4 rounded-2xl bg-[#111317] border border-slate-700 space-y-2.5">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#B7F52A]">Team Fees and Uniforms</h4>
            <p><strong class="text-white">$200 due at registration.</strong> Includes registration, December team fees, two game jerseys, two hats, one belt, and one practice jersey.</p>
            <p><strong class="text-white">$125 first monthly payment.</strong> Due January 10, 2027. Spring and fall monthly fees are $125. Summer monthly fees are $175 in June, July, and August. Monthly fees cover tournament registration and team administration.</p>
            <p><strong class="text-white">Baseball pants purchased separately.</strong> Players need full-length black and white baseball pants. Our uniform vendor offers them at $27 per pair.</p>
          </div>

          <div class="space-y-2">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#67DDF2]">Player Withdrawal</h4>
            <p class="text-slate-300">
              A parent or guardian must give the team manager 30 calendar days’ written notice. Withdrawal takes effect 30 calendar days after the team manager receives the notice, or on a later date stated in the notice. The family must pay all outstanding dues and regular dues through the effective date, even if the player stops attending. Dues for a partial final month are prorated. Any exception for injury, relocation, or family hardship requires written approval from Natomas Sport Association.
            </p>
          </div>

          <div class="space-y-2">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#67DDF2]">Overdue Dues and Payment Plans</h4>
            <p class="text-slate-300">
              Team dues are payable by the stated due date, with a seven-calendar-day grace period. When dues are 30 calendar days overdue, Natomas Sport Association will suspend the player’s tournament eligibility after written notice to the parent or guardian. When dues are 60 calendar days overdue, Natomas Sport Association will remove the player from the roster after giving the parent or guardian written notice. Both deadlines run from the original due date.
            </p>
            <p class="text-slate-300">
              Suspension and removal do not apply while the family is current on a written payment plan approved by the President of Natomas Sport Association. Tournament eligibility resumes when the overdue balance is paid in full or the family is current on an approved plan. Removal ends future dues. Any balance owed through the removal date remains due.
            </p>
          </div>

          <p class="font-bold text-white pt-1">
            I am the player’s parent or legal guardian. I am registering the player for Bad Hops baseball and agree to the fees and terms on this page.
          </p>
        </div>
      `;

    case 'emergency_auth':
      return `
        <div class="space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
          <div class="space-y-2">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#67DDF2]">Permission to Participate and Assumption of Risk</h4>
            <p class="text-slate-300">
              I give permission for my child to participate in Bad Hops activities organized by Natomas Sport Association, including practices, warm-ups, games, tournaments, and other team events. I understand that baseball involves risks such as being struck by a ball or bat, collisions, falls, and heat illness. These risks can result in serious injury. I voluntarily accept the risks inherent in ordinary baseball participation on behalf of myself and my child, to the extent permitted by law.
            </p>
          </div>

          <div class="space-y-2">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#B7F52A]">Emergency Care Authorization</h4>
            <p class="text-slate-300">
              I authorize Natomas Sport Association coaches and designated volunteers to provide first aid within their training, call 911, and arrange emergency medical transport for my child when needed. Emergency response takes priority. Team staff will then attempt to notify me or the listed emergency contact as soon as possible.
            </p>
            <p class="text-slate-300">
              If I cannot be reached promptly, I authorize emergency responders and licensed healthcare professionals to evaluate my child and provide medically necessary emergency care. The team may share relevant information with staff and responders involved in my child’s care. I will notify the team manager promptly if this information changes.
            </p>
          </div>
        </div>
      `;

    case 'code_of_conduct':
      return `
        <div class="space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
          <div class="p-4 rounded-2xl bg-[#111317] border border-slate-700 space-y-2">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#B7F52A]">Player Commitment</h4>
            <ul class="space-y-1.5 text-slate-300">
              <li><strong class="text-white">Next pitch.</strong> Reset after mistakes and focus on the next play.</li>
              <li><strong class="text-white">Be a great teammate.</strong> Encourage others and include everyone.</li>
              <li><strong class="text-white">Control what you can control.</strong> Show up prepared and own your effort, attitude, and response.</li>
              <li><strong class="text-white">Be coachable.</strong> Listen, ask questions, and put feedback to work.</li>
              <li><strong class="text-white">Respect the game.</strong> Play hard and fair. Treat teammates, coaches, opponents, and umpires with respect. Tell an adult right away if you are hurt or feel unsafe.</li>
            </ul>
          </div>

          <div class="p-4 rounded-2xl bg-[#111317] border border-slate-700 space-y-2">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#67DDF2]">Parent and Guardian Commitment</h4>
            <p class="text-slate-300">
              I’ll help my player arrive prepared and on time. I’ll let the coach or team manager know as soon as possible about absences or conflicts.
            </p>
            <p class="text-slate-300">
              I’ll encourage players, let coaches coach, and treat umpires, opponents, and families with respect. I’ll bring concerns directly and privately to the coach or team manager. For an immediate safety concern, I’ll speak up right away.
            </p>
          </div>

          <p class="font-bold text-white">We’ve read these expectations and agree to follow them.</p>
        </div>
      `;

    case 'safety_ack':
      return `
        <div class="space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
          <p class="text-slate-300 font-semibold">
            Parent or guardian and player: review this page and the attached CDC handouts (available in your Team Documents section) together before signing.
          </p>

          <div class="p-4 rounded-2xl bg-[#111317] border border-slate-700 space-y-2">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#67DDF2]">Concussion and Head Injury</h4>
            <p class="text-slate-300">
              A concussion is a brain injury that can follow a blow to the head or body. Signs can include headache, dizziness, nausea, confusion, trouble remembering, balance problems, or vision changes. Symptoms can appear later and can affect learning, sleep, and daily activities. A repeat injury during recovery can have serious consequences.
            </p>
            <p class="text-slate-300">
              Report a suspected head injury immediately. The player comes out for the rest of the day and needs evaluation and written clearance from a licensed healthcare provider before returning. Follow the provider’s plan for a gradual return to school. For a diagnosed concussion or other head injury, complete a supervised, gradual return-to-play protocol lasting at least seven days.
            </p>
          </div>

          <div class="p-4 rounded-2xl bg-[#111317] border border-slate-700 space-y-2">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#F02AA8]">Sudden Cardiac Arrest</h4>
            <p class="text-slate-300">
              Sudden cardiac arrest occurs when the heart stops pumping effectively. It can be fatal. Warning signs of a possible heart problem include fainting, chest pain, racing heartbeat, or unusual shortness of breath during exertion. Sudden collapse, unresponsiveness, and absent or abnormal breathing are signs of cardiac arrest.
            </p>
            <p class="text-slate-300">
              Remove a player who faints or shows signs of a suspected heart condition. A player who faints is out for the day and needs evaluation and written clearance from a licensed healthcare provider before returning. Follow the provider’s instructions for any testing and clearance. If a player collapses, is unresponsive, and is not breathing normally, call 911, start hands-only CPR as directed by the dispatcher, and use an AED as soon as available.
            </p>
          </div>

          <div class="space-y-1.5">
            <h4 class="font-heading text-xs font-black uppercase tracking-wider text-[#B7F52A]">Receipt and Acknowledgment</h4>
            <p class="text-slate-300">
              By signing, we confirm we have read and understand the information on this page and in the attached CDC concussion and heat-illness handouts. We agree to report symptoms promptly to a coach. We also acknowledge receipt of the CDC Opioid Factsheet for Patients.
            </p>
            <p class="text-[11px] text-slate-400 italic">
              California Health and Safety Code §§ 124235 and 124236. Bad Hops also requires the heat-illness review.
            </p>
          </div>
        </div>
      `;

    default:
      return '';
  }
}

export function openPrintableWaiverWindow(slotKey, player = {}, signedDoc = {}) {
  const slot = PACKET_SLOTS.find((s) => s.key === slotKey);
  if (!slot) return;

  const fields = signedDoc.fields || {};
  const signedDate = signedDoc.signedAt?.toDate
    ? signedDoc.signedAt.toDate().toLocaleString()
    : signedDoc.signedAtIso
    ? new Date(signedDoc.signedAtIso).toLocaleString()
    : new Date().toLocaleString();

  let extraFieldsHtml = '';

  if (slotKey === 'fees_agreement') {
    extraFieldsHtml = `
      <table class="meta-table">
        <tr>
          <td><strong>Player Legal Name:</strong> ${escapeHtml(fields.playerLegalName || player.playerName || '')}</td>
          <td><strong>Date of Birth:</strong> ${escapeHtml(fields.dob || player.dob || '')}</td>
        </tr>
        <tr>
          <td><strong>Parent / Guardian:</strong> ${escapeHtml(fields.parentName || player.parentName || '')}</td>
          <td><strong>Relationship:</strong> ${escapeHtml(fields.relationship || 'Parent / Guardian')}</td>
        </tr>
        <tr>
          <td><strong>Email:</strong> ${escapeHtml(fields.email || player.parentEmail || '')}</td>
          <td><strong>Mobile:</strong> ${escapeHtml(fields.phone || player.phone || '')}</td>
        </tr>
      </table>
    `;
  } else if (slotKey === 'emergency_auth') {
    extraFieldsHtml = `
      <table class="meta-table">
        <tr>
          <td><strong>Player Name:</strong> ${escapeHtml(player.playerName || '')}</td>
          <td><strong>Date of Birth:</strong> ${escapeHtml(player.dob || '')}</td>
        </tr>
        <tr>
          <td><strong>Primary Parent/Guardian:</strong> ${escapeHtml(fields.primaryContact || player.parentName || '')}</td>
          <td><strong>Primary Phone:</strong> ${escapeHtml(fields.primaryPhone || player.phone || '')}</td>
        </tr>
        <tr>
          <td><strong>Alternate Emergency Contact:</strong> ${escapeHtml(fields.altContact || '')} (${escapeHtml(fields.altRelationship || '')})</td>
          <td><strong>Alternate Phone:</strong> ${escapeHtml(fields.altPhone || '')}</td>
        </tr>
        <tr>
          <td><strong>Pediatrician / Clinic:</strong> ${escapeHtml(fields.clinicName || 'N/A')}</td>
          <td><strong>Clinic Phone:</strong> ${escapeHtml(fields.clinicPhone || 'N/A')}</td>
        </tr>
        <tr>
          <td colspan="2"><strong>Allergies, Conditions, Medications &amp; Emergency Instructions:</strong><br>${escapeHtml(fields.medicalNotes || 'none')}</td>
        </tr>
      </table>
    `;
  } else if (slotKey === 'code_of_conduct') {
    const photoChoiceText =
      fields.photoPermission === 'decline'
        ? 'NO — I decline photo and video permission.'
        : 'YES — I give permission for public team or association photos/videos.';
    extraFieldsHtml = `
      <table class="meta-table">
        <tr>
          <td colspan="2"><strong>Player Name:</strong> ${escapeHtml(player.playerName || '')}</td>
        </tr>
        <tr>
          <td colspan="2"><strong>Optional Photo &amp; Video Permission Choice:</strong> ${escapeHtml(photoChoiceText)}</td>
        </tr>
      </table>
    `;
  } else if (slotKey === 'safety_ack') {
    extraFieldsHtml = `
      <table class="meta-table">
        <tr>
          <td><strong>Player Name:</strong> ${escapeHtml(player.playerName || '')}</td>
          <td><strong>Team / Division:</strong> ${escapeHtml(player.team || player.division || 'Bad Hops 11U')}</td>
        </tr>
      </table>
    `;
  }

  // Strip dark-theme classes cleanly for crisp black-on-white print output
  const rawAgreementHtml = getAgreementBodyHtml(slotKey)
    .replace(/text-slate-[0-9]+|text-white|text-\[#[0-9A-Fa-f]+\]|bg-\[#[0-9A-Fa-f]+\]|border-slate-[0-9]+/g, '');

  const sigImageHtml = signedDoc.signatureDataUrl
    ? `<div style="margin-top:8px;"><img src="${signedDoc.signatureDataUrl}" alt="Drawn Signature" style="max-height:65px; border-bottom:1px solid #334155;"></div>`
    : '';

  const playerSigRow = slot.requiresPlayerSig
    ? `
      <div class="sig-box">
        <div><strong>Player Digital Signature:</strong> <span class="sig-script">${escapeHtml(signedDoc.playerSignature || '')}</span></div>
        <div><strong>Date Signed:</strong> ${escapeHtml(signedDate)}</div>
      </div>
    `
    : '';

  const win = window.open('', '_blank', 'width=860,height=920');
  if (!win) {
    alert('Please allow pop-ups in your browser to view/print the PDF copy.');
    return;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHtml(slot.title)} - ${escapeHtml(player.playerName || 'Player')}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; font-size: 13px; }
        .top-bar { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; }
        .org-label { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #0369a1; }
        h1 { font-size: 20px; margin: 4px 0 0; }
        .print-btn { background: #0f172a; color: #fff; border: none; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 12px; }
        .meta-table { width: 100%; border-collapse: collapse; margin: 14px 0; }
        .meta-table td { border: 1px solid #cbd5e1; padding: 8px 10px; vertical-align: top; }
        h4 { margin: 14px 0 4px; font-size: 13px; text-transform: uppercase; color: #0f172a; }
        p, ul { margin: 6px 0; }
        .sig-section { margin-top: 22px; border-top: 2px solid #cbd5e1; padding-top: 14px; display: grid; gap: 12px; }
        .sig-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
        .sig-script { font-family: "Georgia", serif; font-style: italic; font-size: 18px; font-weight: bold; color: #0f172a; }
        .audit { margin-top: 14px; font-size: 11px; color: #475569; }
        @media print { .no-print { display: none !important; } body { margin: 14px; } }
      </style>
    </head>
    <body>
      <div class="top-bar">
        <div>
          <div class="org-label">Natomas Sport Association / Bad Hops Baseball</div>
          <h1>${escapeHtml(slot.title)}</h1>
        </div>
        <button class="print-btn no-print" onclick="window.print()">Print / Save as PDF</button>
      </div>

      ${extraFieldsHtml}

      <div class="agreement-content">
        ${rawAgreementHtml}
      </div>

      <div class="sig-section">
        ${playerSigRow}
        <div class="sig-box">
          <div><strong>Parent / Legal Guardian Signature:</strong> <span class="sig-script">${escapeHtml(signedDoc.parentSignature || '')}</span></div>
          ${sigImageHtml}
          <div style="margin-top:6px;"><strong>Date &amp; Time Signed:</strong> ${escapeHtml(signedDate)}</div>
        </div>
      </div>

      <div class="audit">
        Authenticated Electronic Signature Record • Signer Account: ${escapeHtml(signedDoc.signedByEmail || '')} • Natomas Sport Association Official Portal
      </div>
    </body>
    </html>
  `);
  win.document.close();
}
