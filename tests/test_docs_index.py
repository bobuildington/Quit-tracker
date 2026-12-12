from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_docs_index import parse_page


class DocumentationIndexParserTests(unittest.TestCase):
    def test_extracts_body_text_and_omits_navigation_and_scripts(self):
        source = """
        <html><head><title>Example Python page</title>
        <script>this should never be indexed</script></head>
        <body><nav>navigation-only phrase</nav>
        <main><h1>Example heading</h1>
        <p>The searchable documentation body includes pathlib and file handling.</p>
        <pre><code>from pathlib import Path</code></pre>
        </main></body></html>
        """
        title, text = parse_page(source, "fallback.html")
        self.assertEqual(title, "Example Python page")
        self.assertIn("searchable documentation body", text)
        self.assertIn("from pathlib import Path", text)
        self.assertNotIn("navigation-only phrase", text)
        self.assertNotIn("this should never be indexed", text)


if __name__ == "__main__":
    unittest.main()
