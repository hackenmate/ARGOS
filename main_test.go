package main

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestRange(t *testing.T) {
	a := append([]byte("0000ftyp"), bytes.Repeat([]byte("x"), 3000)...)
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Range") != "bytes=900-" {
			t.Error("range")
		}
		http.ServeContent(w, r, "v.mp4", time.Time{}, bytes.NewReader(a))
	}))
	defer ts.Close()
	p := t.TempDir() + "/a.mp4"
	os.WriteFile(p+".part", a[:900], 0644)
	if e := download(context.Background(), ts.URL, p, true); e != nil {
		t.Fatal(e)
	}
	got, _ := os.ReadFile(p)
	if !bytes.Equal(got, a) {
		t.Fatal("mismatch")
	}
}
func TestData(t *testing.T) {
	if len(rows) != 10101 {
		t.Fatal(len(rows))
	}
	for i, a := range rows[1:] {
		if (a[0] == "Videos") != (i >= 10000) || strings.Contains(a[6], "..") {
			t.Fatal(i)
		}
	}
}
