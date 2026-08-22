Khmer PDF AI v3

អ្វីដែលបានកែលម្អ
- Khmer Unicode extraction ថ្មី ដើម្បីកាត់បន្ថយការបាត់ស្រៈ និងអក្សររត់រប៉ាត់។
- OCR High/Very High/Ultra ជាមួយ grayscale/contrast preprocessing។
- Word 2 របៀប៖
  1) Original-Look Word: រក្សារូបរាងដើមបំផុត (ទំព័រជារូបភាព; អក្សរមិន editable)
  2) Editable Word: អក្សរអាចកែបាន (layout best-effort)
- Khmer Neural voice: km-KH-SreymomNeural (ស្រី), km-KH-PisethNeural (ប្រុស) តាម Azure Speech។
- Google Cloud Vision គាំទ្រ Khmer OCR (km) សម្រាប់ការកែលម្អបន្ថែមនៅ version backend។

សូម Replace file ទាំងនេះក្នុង GitHub repository:
index.html
app.js
manifest.webmanifest
sw.js
icon.svg

ចំណាំ៖ Scan PDF មិនអាចធានា OCR 100% ព្រោះអាស្រ័យលើ resolution, blur, skew និង font។ Original-Look Word គឺវិធីដែលរក្សារូបរាងដើមបានជិត 100% បំផុត។
