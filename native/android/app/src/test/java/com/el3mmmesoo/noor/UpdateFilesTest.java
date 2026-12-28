package com.el3mmmesoo.noor;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/** فحص أدوات التحديث اللي مالهاش علاقة بأندرويد: الرابط والبصمة وحساب SHA-256. */
public class UpdateFilesTest {

    private static final String ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    @Test
    public void httpsOnly() {
        assertTrue(UpdateFiles.isHttpsUrl("https://github.com/El3mMeso/noor/releases/download/v1.1.5/Noor-v1.1.5.apk"));
        assertFalse(UpdateFiles.isHttpsUrl("http://github.com/x.apk"));
        assertFalse(UpdateFiles.isHttpsUrl("file:///etc/passwd"));
        assertFalse(UpdateFiles.isHttpsUrl("javascript:alert(1)"));
        assertFalse(UpdateFiles.isHttpsUrl("https://"));
        assertFalse(UpdateFiles.isHttpsUrl(" https://x y.apk "));
        assertFalse(UpdateFiles.isHttpsUrl(null));
    }

    @Test
    public void hashShape() {
        assertEquals(ABC, UpdateFiles.normalizeHash(ABC.toUpperCase()));
        assertEquals(ABC, UpdateFiles.normalizeHash("  " + ABC + "\n"));
        assertNull(UpdateFiles.normalizeHash(ABC.substring(1)));
        assertNull(UpdateFiles.normalizeHash(ABC + "0"));
        assertNull(UpdateFiles.normalizeHash(ABC.substring(0, 63) + "g"));
        assertNull(UpdateFiles.normalizeHash(""));
        assertNull(UpdateFiles.normalizeHash(null));
    }

    @Test
    public void comparesHashes() {
        assertTrue(UpdateFiles.sameHash(ABC, ABC));
        assertTrue(UpdateFiles.sameHash(ABC.toUpperCase(), ABC));
        assertFalse(UpdateFiles.sameHash(ABC, ABC.replace('a', 'b')));
        assertFalse(UpdateFiles.sameHash(ABC, null));
        assertFalse(UpdateFiles.sameHash(null, null));
        assertFalse(UpdateFiles.sameHash("", ""));
    }

    @Test
    public void hashesFile() throws Exception {
        File f = File.createTempFile("noor-update", ".apk");
        try {
            try (FileOutputStream out = new FileOutputStream(f)) {
                out.write("abc".getBytes(StandardCharsets.US_ASCII));
            }
            assertEquals(ABC, UpdateFiles.sha256(f));
            try (FileOutputStream out = new FileOutputStream(f, true)) {
                out.write("d".getBytes(StandardCharsets.US_ASCII));
            }
            assertFalse(UpdateFiles.sameHash(ABC, UpdateFiles.sha256(f)));
            assertEquals("88d4266fd4e6338d13b845fcf289579d209c897823b9217da3e161936f031589", UpdateFiles.sha256(f));
        } finally {
            assertTrue(f.delete() || !f.exists());
        }
    }

    @Test
    public void emptyFileHasKnownHash() throws Exception {
        File f = File.createTempFile("noor-empty", ".apk");
        try {
            assertEquals("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", UpdateFiles.sha256(f));
        } finally {
            assertTrue(f.delete() || !f.exists());
        }
    }
}
