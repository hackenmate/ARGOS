package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	_ "embed"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"image/jpeg"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

//go:embed datos.csv
var data string

//go:embed panel.html
var panel string
var rows, _ = csv.NewReader(strings.NewReader(data)).ReadAll()
var mu sync.Mutex
var stop context.CancelFunc
var s = struct {
	Dir, State, Last string
	Run              bool
	Count            map[string]int
	Errors           int
	Bytes            int64
}{State: "En espera", Count: map[string]int{}}
var client = http.Client{Timeout: 30 * time.Minute}

func request(c context.Context, u string, n int64) (*http.Response, error) {
	q, e := http.NewRequestWithContext(c, "GET", u, nil)
	if e != nil {
		return nil, e
	}
	if n > 0 {
		q.Header.Set("Range", fmt.Sprintf("bytes=%d-", n))
	}
	r, e := client.Do(q)
	if e != nil {
		return nil, e
	}
	if r.StatusCode != 200 && r.StatusCode != 206 {
		r.Body.Close()
		return nil, fmt.Errorf("HTTP %d", r.StatusCode)
	}
	return r, nil
}
func valid(p string, v bool) bool {
	f, e := os.Open(p)
	if e != nil {
		return false
	}
	defer f.Close()
	if !v {
		_, e = jpeg.Decode(f)
		return e == nil
	}
	var b [8]byte
	_, e = io.ReadFull(f, b[:])
	st, _ := f.Stat()
	return e == nil && string(b[4:]) == "ftyp" && st.Size() > 1024
}
func download(c context.Context, u, p string, v bool) error {
	tmp := p + ".part"
	var n int64
	if st, e := os.Stat(tmp); e == nil {
		n = st.Size()
	}
	r, e := request(c, u, n)
	if e != nil {
		if strings.Contains(e.Error(), "416") {
			os.Remove(tmp)
		}
		return e
	}
	defer r.Body.Close()
	flags := os.O_CREATE | os.O_WRONLY | os.O_TRUNC
	if r.StatusCode == 206 {
		if !strings.HasPrefix(r.Header.Get("Content-Range"), fmt.Sprintf("bytes %d-", n)) {
			return fmt.Errorf("rango inválido")
		}
		flags = os.O_CREATE | os.O_WRONLY | os.O_APPEND
	}
	f, e := os.OpenFile(tmp, flags, 0644)
	if e != nil {
		return e
	}
	w, e := io.Copy(f, r.Body)
	ce := f.Close()
	if e != nil {
		return e
	}
	if ce != nil {
		return ce
	}
	if r.ContentLength >= 0 && w != r.ContentLength {
		return io.ErrUnexpectedEOF
	}
	if !valid(tmp, v) {
		os.Remove(tmp)
		return fmt.Errorf("formato inválido")
	}
	return os.Rename(tmp, p)
}
func item(c context.Context, dir string, a []string) error {
	v := a[0] == "Videos"
	ext := ".jpg"
	if v {
		ext = ".mp4"
	}
	p := filepath.Join(dir, a[0], fmt.Sprintf("%x", sha256.Sum256([]byte(a[1])))[:20]+ext)
	if a[6] != "" {
		p = filepath.Join(dir, a[6])
	}
	if !valid(p, v) {
		u := a[11]
		if v && !strings.HasSuffix(u, ".mp4") {
			r, e := request(c, a[10], 0)
			if e != nil {
				return e
			}
			defer r.Body.Close()
			var links []string
			if e = json.NewDecoder(r.Body).Decode(&links); e != nil {
				return e
			}
			u = ""
			for _, suffix := range []string{"~mobile.mp4", "~small.mp4", "~medium.mp4", "~orig.mp4", "~large.mp4", ".mp4"} {
				for _, l := range links {
					if strings.HasSuffix(l, suffix) && strings.HasPrefix(l, "https://images-assets.nasa.gov/") {
						u = l
						break
					}
				}
				if u != "" {
					break
				}
			}
			if u == "" {
				return fmt.Errorf("sin MP4")
			}
		}
		if e := download(c, u, p, v); e != nil {
			return e
		}
	}
	st, e := os.Stat(p)
	if e != nil {
		return e
	}
	mu.Lock()
	defer mu.Unlock()
	if f, err := os.OpenFile(filepath.Join(dir, "ARGOS_local.csv"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0644); err == nil {
		w := csv.NewWriter(f)
		w.Write([]string{a[0], a[1], a[2], p, a[10]})
		w.Flush()
		f.Close()
	}
	s.Count[a[0]]++
	s.Bytes += st.Size()
	s.Last = a[2]
	return nil
}
func run(c context.Context, d string) {
	defer func() {
		mu.Lock()
		defer mu.Unlock()
		s.Run = false
		s.State = "Completado"
		if s.Errors > 0 {
			s.State = "Reintentar pendientes"
		}
		if c.Err() != nil {
			s.State = "En pausa"
		}
	}()
	jobs := make(chan []string)
	var wg sync.WaitGroup
	for i := 0; i < 5; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for a := range jobs {
				if c.Err() != nil {
					return
				}
				e := item(c, d, a)
				if e != nil && c.Err() == nil {
					time.Sleep(time.Second)
					e = item(c, d, a)
				}
				if e != nil && c.Err() == nil {
					mu.Lock()
					s.Errors++
					f, err := os.OpenFile(filepath.Join(d, "errores.log"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0644)
					if err == nil {
						fmt.Fprintln(f, a[1], e)
						f.Close()
					}
					mu.Unlock()
				}
			}
		}()
	}
loop:
	for i, a := range rows[1:10001] {
		select {
		case jobs <- a:
		case <-c.Done():
			break loop
		}
		if i%100 == 0 {
			select {
			case jobs <- rows[10001+i/100]:
			case <-c.Done():
				break loop
			}
		}
	}
	close(jobs)
	wg.Wait()
}
func main() {
	home, _ := os.UserHomeDir()
	cfg := filepath.Join(home, ".argos-carpeta")
	s.Dir = filepath.Join(home, "ARGOS")
	if b, e := os.ReadFile(cfg); e == nil {
		s.Dir = string(b)
	}
	ln, e := net.Listen("tcp4", "127.0.0.1:0")
	if e != nil {
		panic(e)
	}
	key := fmt.Sprintf("/%x/", rand.Text())
	url := "http://" + ln.Addr().String() + key
	http.HandleFunc(key, func(w http.ResponseWriter, r *http.Request) {
		if r.Host != ln.Addr().String() {
			http.Error(w, "", 403)
			return
		}
		mu.Lock()
		defer mu.Unlock()
		w.Header().Set("Cache-Control", "no-store")
		if r.URL.Path == key {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			io.WriteString(w, panel)
			return
		}
		if r.Method != "POST" || r.Header.Get("X-Argos") != "1" {
			http.Error(w, "", 403)
			return
		}
		switch r.URL.Path[len(key):] {
		case "start":
			if !s.Run {
				d := strings.TrimSpace(r.FormValue("dir"))
				if !filepath.IsAbs(d) || strings.HasPrefix(d, "\\") {
					http.Error(w, "Usa una ruta local completa", 400)
					return
				}
				for _, g := range []string{"Marte", "Tierra", "Luna", "Webb", "Hubble", "Planetas", "Sol", "Asteroides_cometas", "Videos"} {
					if e := os.MkdirAll(filepath.Join(d, g), 0755); e != nil {
						http.Error(w, e.Error(), 400)
						return
					}
				}
				test, e := os.CreateTemp(d, "prueba")
				if e != nil {
					http.Error(w, e.Error(), 400)
					return
				}
				test.Close()
				os.Remove(test.Name())
				os.WriteFile(cfg, []byte(d), 0600)
				os.WriteFile(filepath.Join(d, "ARGOS_catalogo_base.csv"), []byte(data), 0644)
				s.Dir = d
				os.WriteFile(filepath.Join(d, "ARGOS_local.csv"), []byte("\xef\xbb\xbfGrupo,ID,Titulo,Ruta,Fuente\n"), 0644)
				s.Count = map[string]int{}
				s.Errors = 0
				s.Bytes = 0
				s.Run = true
				s.State = "Descargando"
				ctx, cancel := context.WithCancel(context.Background())
				stop = cancel
				go run(ctx, d)
			}
		case "pause":
			if s.Run {
				stop()
				s.State = "Pausando…"
			}
		case "open":
			if runtime.GOOS == "windows" {
				exec.Command("explorer.exe", s.Dir).Start()
			}
		case "exit":
			if s.Run {
				stop()
			}
			go func() { time.Sleep(500 * time.Millisecond); os.Exit(0) }()
		}
		json.NewEncoder(w).Encode(s)
	})
	fmt.Println(url)
	if runtime.GOOS == "windows" {
		exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	}
	http.Serve(ln, nil)
}
