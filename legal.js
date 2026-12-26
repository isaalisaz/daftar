/* سياسة الخصوصية والشروط: نص واحد للتطبيق ولصفحة privacy.html */
{
  const c = window.DAFTAR_CONFIG || {}, e = s => String(s).replace(/[&<>"']/g, x => '&#' + x.charCodeAt(0) + ';');
  const who = e(c.sellerName || '________ (اسم مزوّد التطبيق)'), call = e(c.sellerContact || '________ (وسيلة التواصل)');
  const sec = l => l.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('');
  window.LEGAL = {
    date: '24/12/2026',
    short: ['بياناتك على جهازك، وبحساب Google تبعك إذا ربطته.', 'نحنا ما منشوفها وما عنا نسخة منها.', 'إذا ضاع الجهاز وما في نسخة احتياطية، ما حدا بيقدر يرجعها.'],
    privacy: sec([
      ['مين نحنا', `«دفتر» تطبيق لإدارة المحلات، مقدّم من ${who}. للتواصل: ${call}.`],
      ['شو بينحفظ', 'يلي بتكتبه إنت: البضاعة والأسعار، الفواتير، المصاريف، أسماء الزبائن والموردين وأرقامهم وديونهم، وأسماء العمال وعملياتهم.'],
      ['وين بينحفظ', 'على جهازك. وإذا ربطت Google Drive، بتنحط نسخة بمجلد اسمه «دفتر - نسخة احتياطية» بحسابك إنت.'],
      ['مين بيشوفها', 'إنت، وأي شخص بيوصل لجهازك أو لحسابك بـ Google. مزوّد التطبيق ما بتوصله هالبيانات وما بيقدر يفتحها أو يرجعها.'],
      ['ما في تتبع', 'ما في إعلانات، ولا أدوات تحليل، ولا بيع بيانات. الموقع يلي بينزل منه التطبيق ممكن يسجّل عنوان الإنترنت متل أي موقع، بدون بيانات المحل.'],
      ['Google Drive', 'الربط اختياري. منطلب صلاحية الملفات يلي أنشأها التطبيق أو فتحتها فيه بس (drive.file)، وما منقدر نقرأ باقي ملفاتك. منستعملها للنسخ الاحتياطي والمزامنة بين أجهزتك فقط. استخدام المعلومات المستلمة من واجهات Google بيلتزم بسياسة بيانات المستخدم لخدمات Google API، بما فيها شروط الاستخدام المحدود. فيك تلغي الربط من التطبيق أو من إعدادات حساب Google.'],
      ['الكاميرا', 'بتشتغل بس لما تفتح مسح الباركود. صورة المسح ما بتنحفظ وما بتطلع من الجهاز. قارئ الباركود (ML Kit من Google) ممكن يبعت لـ Google معلومات تقنية عن شغله، بدون الصور. وصور البضاعة يلي بتختارها إنت بتنحفظ مع المنتج.'],
      ['بيانات زبائنك', 'إنت المسؤول عنها. خبّر الزبون إنك بتسجل اسمه ورقمه ودينه، ولا تكتب أكتر من اللازم. إذا طلب، صحّحها، أو احذف اسمه ورقمه من ملفه بعد تسديد الدين. ممكن تضل نسخ أقدم مدة ضمن سجل إصدارات Drive وبالنسخ يلي نزّلتها.'],
      ['مدة الحفظ والحذف', 'البيانات بتضل لحتى تمسحها. من الإعدادات بتمسح كل شي عن الجهاز، ونسخة Drive بتحذفها من حسابك.'],
      ['التغييرات', 'إذا تغيّرت السياسة منغيّر تاريخها وبيظهر النص الجديد بالتطبيق.']
    ]),
    terms: sec([
      ['الاستخدام', 'التطبيق أداة لتسجيل حسابات محلك. ممنوع استعماله لتزوير فواتير أو غش زبون أو مورد.'],
      ['صدق السجل', 'الفاتورة ما بتنحذف. الإلغاء والمرتجع بيضلوا بالسجل مع السبب والوقت.'],
      ['الأرقام', 'النتائج بتعتمد على صحة يلي بتكتبه. التطبيق ما بيغني عن محاسب، وواجباتك القانونية والضريبية عليك.'],
      ['النسخ الاحتياطي', 'مسؤوليتك تربط Drive أو تنزّل نسخة، وتحافظ على حسابك. مزوّد التطبيق ما عنده نسخة ليرجعها.'],
      ['مسؤولية مزوّد التطبيق', `${who} مسؤول إنه يعطيك تطبيق متل ما انوصف، ويقلك بصراحة عن حدوده. ما بيتحمل ضياع بيانات ما انعمل إلها نسخة، أو سوء استعمال الجهاز. هالبند ما بيلغي أي حق بيعطيك ياه القانون.`],
      ['توقف الخدمات الخارجية', 'إذا توقف Google Drive، التطبيق بيكمل على جهازك والنسخ لملف بيضل شغّال.']
    ]),
    en: `<h2>Privacy policy (English summary)</h2><p>Daftar is a bookkeeping and point-of-sale app for small shops, provided by ${who} (${call}). All shop data is stored on the user's own device. If the user chooses to connect Google Drive, the app requests only the drive.file scope and uses it to create, read and update its own backup files in the user's own Drive, for backup and for syncing the user's devices. The provider does not receive, store, sell or share this data, and does not use it for advertising or to train AI models. Daftar's use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements. Users can disconnect in the app or in their Google Account, and delete the backup folder from their Drive at any time.</p>`
  };
  const b = document.getElementById('legal');
  if (b) b.innerHTML = `<h2>سياسة الخصوصية</h2><p>آخر تحديث: ${LEGAL.date}</p>${LEGAL.privacy}<h2>شروط الاستخدام</h2>${LEGAL.terms}<div dir="ltr" lang="en">${LEGAL.en}</div>`;
}
