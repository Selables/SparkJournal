# SparkJournal - Professional Trading Journal

A free, browser-based trading journal inspired by TraderSync. Track, analyze, and improve your trading performance with powerful analytics and beautiful visualizations.

![SparkJournal](https://img.shields.io/badge/version-1.1.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## 🚀 Features

### 📝 Easy Trade Logging
- Quick and intuitive trade entry form
- Track entry/exit prices, stop loss, take profit
- Add position size, tags, and detailed notes
- Edit or delete trades anytime
- **NEW:** Search and filter trades by symbol, tags, or notes
- **NEW:** Filter by direction (Buy/Sell) and result (Win/Loss)

### 📊 Advanced Analytics
- **Real-time Statistics**: Total trades, win rate, P/L, average trade, best/worst trades
- **Risk Management**: Track Risk:Reward ratios
- **Best Strategy Tracker**: Highlighted card showing your top performing strategy with trophy icon
- **NEW:** Performance by Symbol - Detailed breakdown of trades per symbol
- **Visual Charts** (Monthly View):
  - Equity curve (cumulative P/L over time)
  - Win rate by day of week
  - Performance by strategy/tag
  - Performance by time of day
- **Interactive Calendar**: Navigate months to see analytics for specific periods
  - Click on any day to view trades from that date
  - Click on week summaries to view all trades from that week
  - Automatic highlighting and filtering in Trade History

### 📄 Export & Reports
- Export trades to CSV for Excel analysis
- **NEW:** Import trades from CSV files
- Generate PDF performance reports
- Backup and restore your entire journal
- Printable trade summaries

### 📅 Annual Review (NEW!)
- **Comprehensive Yearly Overview**: Complete trading performance for any year
- **Annual Statistics**: Total trades, win rate, P/L, best/worst months, best strategy
- **12-Month Calendar**: Visual grid showing monthly performance with clickable navigation
- **Performance Charts**: Monthly P/L breakdown and cumulative performance graphs
- **Export Options**: Download annual PDF review and CSV data
- **Year Navigation**: Easily switch between years to compare performance
- **Click to Drill Down**: Click any month to view detailed analytics

### ⚙️ Customization
- **Theme**: Light and dark mode support
- **Currency**: USD, EUR, GBP, GHS, JPY
- **Privacy**: All data stored locally in your browser

### 🎯 Additional Features
- Demo data generator for testing
- Daily trading tips
- **NEW:** Keyboard shortcuts for quick navigation
- Responsive design (desktop & tablet)
- No login, no subscriptions, 100% free

## 🛠️ Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Charts**: Chart.js 4.4.0
- **PDF Export**: jsPDF 2.5.1
- **Accounts & storage**: Firebase Authentication + Cloud Firestore (`firebase-api.js`)
- **Hosting**: GitHub Pages (static files only, no server code)
- **Fonts**: Google Fonts (Inter)

## 📦 Running it

Live site: https://selables.github.io/SparkJournal/

To run a copy locally, serve the folder over HTTP (Firebase sign-in works on `localhost`):
```bash
python -m http.server 8000
# Then open: http://localhost:8000
```

### How the backend works
The app was first built for PHP + MySQL. GitHub Pages can't run PHP, so `firebase-api.js`
answers the app's `api/*.php` requests in the browser using Firebase, with the same JSON the
PHP files returned. Data lives in Firestore under `users/{uid}` (trades, diary, screenshots,
profile). `firestore.rules` holds the security rules: each account can only read and write its
own data. Usernames sign in as `<username>@users.sparkjournal.invalid` Firebase accounts.

## 📖 Usage Guide

### Adding Your First Trade
1. Navigate to **Trading Journal** page
2. Fill in the trade details:
   - Date, Symbol, Direction (Buy/Sell)
   - Entry and Exit prices
   - Stop Loss and Take Profit (optional)
   - Position Size
   - Tags/Strategy and Notes
3. Click **Add Trade**

### Viewing Analytics
1. Go to **Analytics** page
2. View your performance metrics:
   - Win rate, total P/L, average trade
   - Equity curve showing cumulative performance
   - Day-of-week analysis
   - Strategy performance breakdown

### Importing/Exporting Data
1. Visit **Reports** page
2. **Import CSV**: Upload a CSV file with columns: Date, Symbol, Direction, Entry, Exit, Size
3. **Export** options:
   - **CSV**: For spreadsheet analysis
   - **PDF**: For printable reports
   - **JSON Backup**: For data backup

### Customizing Settings
1. Open **Settings** page
2. Toggle dark mode
3. Select your preferred currency
4. Manage your data (reset if needed)

## 🎨 Screenshots

### Home Page
Clean landing page with feature overview and daily trading tips.

### Trading Journal
Intuitive form for logging trades with a comprehensive trade history table.

### Analytics Dashboard
Beautiful charts and statistics showing your trading performance.

### Reports
Easy export options for CSV, PDF, and JSON backups.

## 💾 Data Storage

Your trades, diary entries, screenshots and profile are saved to your account in Cloud
Firestore, so you see the same journal on every device you sign in on. Theme and currency
settings stay in each browser.

### Important Notes:
- **Back up regularly** using the Reports page (JSON backup)
- Screenshots are compressed before saving so each fits in one database record

## 🔒 Privacy & Security

- ✅ Each account can only read and write its own data (enforced by `firestore.rules`)
- ✅ Passwords are handled by Firebase Authentication, never stored by the app

## 🎯 Demo Data

Want to test the features? Use the **Generate Demo Data** button on the Trading Journal page to add 20 sample trades.

## 🌐 Browser Compatibility

SparkJournal works on all modern browsers:
- ✅ Chrome/Edge (recommended)
- ✅ Firefox
- ✅ Safari
- ✅ Opera

## 📱 Responsive Design

Optimized for:
- 💻 Desktop (1920px+)
- 💻 Laptop (1366px+)
- 📱 Tablet (768px+)

## ✨ What's New in v1.1.0

- ✅ **Search & Filter**: Search trades by symbol, tags, or notes with real-time filtering
- ✅ **Direction & Result Filters**: Filter trades by Buy/Sell and Win/Loss
- ✅ **Symbol Statistics**: View detailed performance breakdown by trading symbol
- ✅ **CSV Import**: Import trades from CSV files with automatic P/L calculation
- ✅ **Keyboard Shortcuts**: Navigate quickly with Ctrl/Cmd shortcuts
- ✅ **Enhanced UI**: Improved table actions and responsive design

## ⌨️ Keyboard Shortcuts

- **Ctrl/Cmd + J** - Jump to Trading Journal
- **Ctrl/Cmd + A** - View Analytics Dashboard
- **Ctrl/Cmd + H** - Go to Home
- **Ctrl/Cmd + E** - Export to CSV
- **Ctrl/Cmd + /** - Focus search input

## 🚧 Roadmap

Future enhancements (optional):
- [ ] Multiple journal support
- [ ] Trade screenshots/attachments
- [ ] Calendar view
- [ ] Performance goals tracking
- [ ] Social sharing (anonymous)
- [ ] Advanced chart customization

## 🤝 Contributing

This is a standalone project, but feel free to:
- Report bugs or issues
- Suggest new features
- Fork and customize for your needs

## 📄 License

MIT License - Free to use, modify, and distribute.

## 📧 Contact

For questions, feedback, or support:
- **Email**: support@sparkjournal.app
- **Version**: 1.1.0

## 🙏 Acknowledgments

- Inspired by TraderSync
- Built with Chart.js for visualizations
- Icons from Feather Icons style
- Font: Inter by Rasmus Andersson

## ⚡ Quick Start Checklist

- [ ] Open `index.html` in your browser
- [ ] Add your first trade
- [ ] Check the Analytics page
- [ ] Set your preferred currency in Settings
- [ ] Enable dark mode if you prefer
- [ ] Backup your data regularly

---

**Happy Trading! 📈**

Remember: The best traders are the ones who learn from their data. Keep journaling consistently!
