package main

import (
	"log"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"

	"word-purse/server/internal/db"
	"word-purse/server/internal/handlers"
	"word-purse/server/internal/middleware"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("no .env file found, using environment variables")
	}

	database := db.Connect()
	defer database.Close()
	db.Migrate(database)

	r := gin.Default()
	r.Use(middleware.CORS())

	adminToken := os.Getenv("ADMIN_TOKEN")
	if adminToken == "" {
		log.Println("ADMIN_TOKEN not set: only submitters can edit their own words")
	}
	wordHandler := handlers.NewWordHandler(database, adminToken)

	// Per-visitor rate limits: burst first, then one request per interval.
	// Generous enough for a group sharing one Wi-Fi network, tight enough to
	// stop a script from flooding the purse with words or carries.
	var (
		anyRequest = middleware.NewRateLimiter(100*time.Millisecond, 60).Middleware() // ~10/s
		addWord    = middleware.NewRateLimiter(20*time.Second, 5).Middleware()        // 5, then 3/min
		editWord   = middleware.NewRateLimiter(5*time.Second, 10).Middleware()        // 10, then 12/min
		carryWord  = middleware.NewRateLimiter(2*time.Second, 20).Middleware()        // 20, then 30/min
	)

	api := r.Group("/api", anyRequest)
	{
		api.GET("/words", wordHandler.ListWords)
		api.GET("/words/search", wordHandler.SearchWords)
		api.GET("/words/:id", wordHandler.GetWord)
		api.POST("/words", addWord, wordHandler.CreateWord)
		api.PUT("/words/:id", editWord, wordHandler.UpdateWord)
		api.PUT("/words/:id/upvote", carryWord, wordHandler.UpvoteWord)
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
