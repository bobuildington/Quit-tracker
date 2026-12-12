from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_docs_index import parse_page


class DocumentationIndexParserTests(unittest.TestCase):
    def test_extracts_search_text_and_sanitized_renderable_html(self):
        source = """
        <html><head><title>Example Python page</title>
        <script>this should never be indexed</script></head>
        <body><nav>navigation-only phrase</nav>
        <main><h1 id="example">Example heading</h1>
        <p>The searchable documentation body includes pathlib and file handling.</p>
        <pre><code>from pathlib import Path</code></pre>
        <a href="../library/pathlib.html#path">Path documentation</a>
        <img src="../_images/example.png" onerror="alert(1)" alt="Example diagram">
        </main></body></html>
        """
        title, text, rendered = parse_page(source, "fallback.html", "tutorial/example.html", "3.14")
        self.assertEqual(title, "Example Python page")
        self.assertIn("searchable documentation body", text)
        self.assertIn("from pathlib import Path", text)
        self.assertNotIn("navigation-only phrase", text)
        self.assertNotIn("this should never be indexed", text)
        self.assertIn('<h1 id="example">Example heading</h1>', rendered)
        self.assertIn('data-doc-link="library/pathlib.html#path"', rendered)
        self.assertIn('src="asset:_images/example.png"', rendered)
        self.assertNotIn("onerror", rendered)
        self.assertNotIn("<script", rendered)
        self.assertNotIn("Example Python page", rendered)


if __name__ == "__main__":
    unittest.main()
