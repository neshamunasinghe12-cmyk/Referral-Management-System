package org.openmrs.module.referrals.api;

import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;

import org.openmrs.module.webservices.rest.web.response.IllegalPropertyException;

/** One optional download per message. Check the file signature as well as the extension. */
public record MessageAttachment(String name, byte[] bytes) {

	private static final int MAX_BYTES = 1024 * 1024;

	public static MessageAttachment parse(String name, String data) {
		if (name == null || !name.matches("[\\p{L}\\p{N}_ -]{1,115}\\.(?i:pdf|png|jpe?g)")
		        || data == null || data.isEmpty() || data.length() > 4 * ((MAX_BYTES + 2) / 3)) {
			throw invalid();
		}
		byte[] bytes;
		try {
			bytes = Base64.getDecoder().decode(data);
		} catch (IllegalArgumentException e) {
			throw invalid();
		}
		String extension = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
		String magic = switch (extension) {
			case "pdf" -> "255044462d";
			case "png" -> "89504e470d0a1a0a";
			default -> "ffd8ff";
		};
		byte[] prefix = HexFormat.of().parseHex(magic);
		if (bytes.length <= prefix.length || bytes.length > MAX_BYTES
		        || !Arrays.equals(prefix, Arrays.copyOf(bytes, prefix.length))) {
			throw invalid();
		}
		return new MessageAttachment(name, bytes);
	}

	private static IllegalPropertyException invalid() {
		return new IllegalPropertyException("Attach a PDF, PNG or JPEG up to 1 MB with a simple file name.");
	}
}
