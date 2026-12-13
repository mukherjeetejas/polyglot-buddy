package com.wortweg.content;

/** Exposes package-private helpers to tests in other packages. */
public final class ContentControllerAccess {

    private ContentControllerAccess() {
    }

    public static boolean matches(String ifNoneMatch, String etag) {
        return ContentController.matches(ifNoneMatch, etag);
    }
}
