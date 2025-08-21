import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export default function FAQ() {
  const faqs = [
    {
      question: "What is the App Store Screenshot Generator?",
      answer:
        "It's a free tool to craft polished screenshots for your mobile app listings on the App Store and Google Play. Customize device frames, overlay text, and tweak layout and styles with ease.",
    },
    {
      question: "Which device models can I use?",
      answer:
        "We currently support popular iPhone, iPad, and Android devices commonly used for store submissions. Portrait orientation is supported for now, and we plan to add more models regularly.",
    },
    {
      question: "Can I upload my own fonts or customize more?",
      answer:
        "Currently, only Google Fonts are supported. If you need custom fonts, you can explore the source code on GitHub or request the feature with your specific use case.",
    },
    {
      question: "How do I save or export screenshots?",
      answer:
        "After designing, you can download images one by one or use bulk export to generate screenshots for multiple device sizes in a single step.",
    },
    {
      question: "Is the tool free to use?",
      answer:
        "Yes, it's entirely free with no limits on how many screenshots you can create.",
    },
    {
      question: "Do I need design experience?",
      answer:
        "No. Whether you're a developer, marketer, product manager, or founder, you can quickly produce professional visuals without design expertise.",
    },
  ];

  return (
    <section className="py-12 bg-gray-50" id="faq">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">
          Frequently Asked Questions
        </h2>
        <Accordion type="single" collapsible>
          {faqs.map((faq, index) => (
            <AccordionItem key={index} value={`item-${index}`} className="bg-white rounded-md border mb-3">
              <AccordionTrigger className="px-4">{faq.question}</AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <p className="text-gray-600">{faq.answer}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
