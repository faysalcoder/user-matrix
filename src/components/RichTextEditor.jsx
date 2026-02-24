import { Editor } from "@tinymce/tinymce-react";

const RichTextEditor = ({ value, onChange }) => {
  return (
    <Editor
      apiKey="imqlisq24cvd4aawkd8bh3f0bjmnupnriv3gs8da4qhs054l"
      value={value}
      onEditorChange={(content) => onChange(content)}
      init={{
        height: 400,
        menubar: true, // show menu bar
        plugins: [
          "advlist",
          "autolink",
          "lists",
          "link",
          "image",
          "charmap",
          "preview",
          "anchor",
          "searchreplace",
          "visualblocks",
          "code",
          "fullscreen",
          "insertdatetime",
          "media",
          "table",
          "help",
          "wordcount",
          "textpattern",
          "lists",
          "powerpaste",
          "emoticons",
        ],
        toolbar:
          "undo redo | formatselect | fontselect fontsizeselect | " +
          "bold italic underline strikethrough forecolor backcolor | " +
          "alignleft aligncenter alignright alignjustify | " +
          "bullist numlist outdent indent | blockquote removeformat | " +
          "link image media | fullscreen code",
        content_style:
          "body { font-family:Helvetica,Arial,sans-serif; font-size:14px }",
        font_formats:
          "Arial=arial,helvetica,sans-serif;" +
          "Courier New=courier new,courier,monospace;" +
          "Georgia=georgia,palatino,serif;" +
          "Tahoma=tahoma,arial,helvetica,sans-serif;" +
          "Times New Roman=times new roman,times,serif;" +
          "Verdana=verdana,geneva,sans-serif",
        fontsize_formats: "8pt 10pt 12pt 14pt 18pt 24pt 36pt",
      }}
    />
  );
};

export default RichTextEditor;
