package main

import (
	"log"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"

	"word-purse/server/internal/auth"
	"word-purse/server/internal/db"
	"word-purse/server/internal/handlers"
	"word-purse/server/internal/middleware"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("no .env file found, using environment variables")
	}
	if os.Getenv("GIN_MODE") == "" {
		gin.SetMode(gin.ReleaseMode)
	}

	database := db.Connect()
	defer database.Close()
	db.Migrate(database)

	r := gin.Default()
	r.Use(middleware.CORS(), middleware.SecurityHeaders())

	admin := auth.NewAdmin(os.Getenv("ADMIN_TOKEN"))
	if !admin.Enabled() {
		log.Println("ADMIN_TOKEN not set: admin sign-in is off; only submitters can edit their own words")
	}
	h := handlers.NewWordHandler(database, admin)

	// Per-visitor rate limits: burst first, then one request per interval.
	// Generous enough for a group sharing one Wi-Fi network, tight enough to
	// stop a script from flooding the purse with words, carries, or reports.
	var (
		anyRequest = middleware.NewRateLimiter(100*time.Millisecond, 60).Middleware() // ~10/s
		addWord    = middleware.NewRateLimiter(20*time.Second, 5).Middleware()        // 5, then 3/min
		editWord   = middleware.NewRateLimiter(5*time.Second, 10).Middleware()        // 10, then 12/min
		carryWord  = middleware.NewRateLimiter(2*time.Second, 20).Middleware()        // 20, then 30/min
		report     = middleware.NewRateLimiter(time.Minute, 5).Middleware()           // 5, then 1/min
		signIn     = middleware.NewRateLimiter(time.Minute, 5).Middleware()           // 5, then 1/min
	)
	appOnly := middleware.RequireAppHeader() // CSRF guard for actions a cookie can authorize

	api := r.Group("/api", anyRequest, middleware.LimitBody())
	{
		api.GET("/words", h.ListWords)
		api.GET("/words/search", h.SearchWords)
		api.GET("/words/:id", h.GetWord)
		api.POST("/words", addWord, h.CreateWord)
		api.PUT("/words/:id", editWord, appOnly, h.UpdateWord)
		api.PUT("/words/:id/upvote", carryWord, h.UpvoteWord)
		api.POST("/words/:id/report", report, h.ReportWord)
	}

	adm := api.Group("/admin", middleware.NoStore())
	{
		adm.GET("/session", h.AdminSession)
		adm.POST("/login", signIn, appOnly, h.AdminLogin)
		adm.POST("/logout", appOnly, h.AdminLogout)

		signedIn := adm.Group("", admin.RequireAdmin())
		signedIn.GET("/reports", h.ListReports)
		signedIn.POST("/words/:id/keep", appOnly, h.KeepWord)
		signedIn.DELETE("/words/:id", appOnly, h.DeleteWord)
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Word Purse API running on :%s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatalf("server failed: %v", err)
	}
}
