package com.zukonium.somewhere;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.FileNotFoundException;
import java.io.IOException;

/** Lets the one app you chose read the one file you chose, for an hour at most. Read only. */
public class SafeProvider extends ContentProvider {

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public String getType(Uri u) {
        SafeDoor.Loan l = SafeDoor.loan(u);
        return l == null ? null : l.mime;
    }

    @Override
    public Cursor query(Uri u, String[] columns, String s, String[] a, String o) {
        SafeDoor.Loan l = SafeDoor.loan(u);
        if (columns == null) columns = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        MatrixCursor c = new MatrixCursor(columns, 1);
        if (l == null) return c;
        Object[] row = new Object[columns.length];
        for (int i = 0; i < columns.length; i++) {
            if (columns[i].equals(OpenableColumns.DISPLAY_NAME)) row[i] = l.name;
            else if (columns[i].equals(OpenableColumns.SIZE)) try {
                row[i] = l.size();
            } catch (IOException e) {
                row[i] = null;
            }
        }
        c.addRow(row);
        return c;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        SafeDoor.Loan l = SafeDoor.loan(u);
        if (l == null) throw new FileNotFoundException("This file is locked again");
        if (!"r".equals(mode)) throw new FileNotFoundException("Read only");
        try {
            return l.open();
        } catch (IOException e) {
            throw new FileNotFoundException(e.getMessage());
        }
    }

    @Override
    public Uri insert(Uri u, ContentValues v) {
        return null;
    }

    @Override
    public int delete(Uri u, String s, String[] a) {
        return 0;
    }

    @Override
    public int update(Uri u, ContentValues v, String s, String[] a) {
        return 0;
    }
}
