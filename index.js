const express=require('express');
const { MongoClient, ServerApiVersion, ObjectId} = require('mongodb');
require('dotenv').config()
const cors=require('cors');
const app=express();
const port=process.env.PORT || 3000 ;

app.use(cors());
app.use(express.json());

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(process.env.MONGODB_URL, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {

     await client.connect();
     const db = client.db("FoodTracking");
      const  usersCollection = db.collection("user");  
    //    const  blogsCollection = db.collection("blog");  
        const  foodCollection = db.collection("food");
        const addtoCardCollection=db.collection("addtoCard");

const verifyFBToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).send({ message: "unauthorized access" });
  }
  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).send({ message: "unauthorized access" });
  }

  // verify the token
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.decoded = decoded;
    next();
  } catch (error) {
    return res.status(403).send({ message: "forbidden access" });
  }
};

// get user
app.get("/user", async (req, res) => {
const result = await usersCollection.find().toArray()
      res.send(result) 
});
//   user post 
    app.post("/user", async (req, res) => {
  if (!usersCollection) return res.status(503).send("Database not connected");
console.log(req.body)
  try {
    const userData = req.body;
    userData.created_at = new Date().toISOString();
    userData.last_loggedIn = new Date().toISOString();

    const query = { email: userData.email };
    const alreadyExists = await usersCollection.findOne(query);

    if (alreadyExists) {
      const result = await usersCollection.updateOne(query, {
        $set: { last_loggedIn: new Date().toISOString() },
      });
      return res.send(result);
    }

    const result = await usersCollection.insertOne(userData);
    res.send(result);
  } catch (error) {
    console.error("❌ Error in /user:", error);
    res.status(500).send("Internal Server Error");
  }
});

app.get("/foods", async (req, res) => {
const result = await foodCollection.find().toArray()
      res.send(result) 
});

 app.get("/food/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await foodCollection.findOne(query);
      res.send(result);
    });

app.get('/nearexpiring', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // start of today

    const fiveDaysLater = new Date(today);
    fiveDaysLater.setDate(today.getDate() + 5);
    fiveDaysLater.setHours(23, 59, 59, 999); // end of the day 5 days later

    const items = await foodCollection
      .find({
        expiryDate: {
          $gte: today,
          $lte: fiveDaysLater
        }
      })
      .sort({ expiryDate: 1 })
      .limit(8)
      .toArray();

    res.json(items);
  } catch (error) {
    console.error('Error fetching near expiring items:', error);
    res.status(500).send({ message: 'Failed to fetch near expiring items' });
  }
});

// ex
app.get('/allfoods/expired', async (req, res) => {
  try {
    const today = new Date();
    const items = await foodCollection
      .find({ expiryDate: { $lt: today } })
      .sort({ expiryDate: 1 })
      .limit(8)
      .toArray();

    res.send(items);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: 'Failed to fetch expired items' });
  }
});

   app.get('/foods/user/:email', async (req, res) => {
  try {
    const { email } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const filter = { userEmail: email };

    const total = await foodCollection.countDocuments(filter);
    const items = await foodCollection
      .find(filter)
      .skip(skip)
      .limit(limit)
      .toArray();

    res.json({ total, items });
  } catch (error) {
    console.error('Error fetching user foods:', error);
    res.status(500).json({ message: 'Server error' });
  }
});
// patch food to update
app.patch('/food/:id',verifyFBToken, async (req, res) => {
  try {
    const id = req.params.id;
    const filter = { _id: new ObjectId(id) };

    // Copy request body into a new object
    const updatedFoodData = { ...req.body };

    // Ensure quantity is a number
    if (updatedFoodData.quantity !== undefined) {
      updatedFoodData.quantity = parseInt(updatedFoodData.quantity, 10);
    }

    // Convert expiryDate to Date object
    if (updatedFoodData.expiryDate) {
      updatedFoodData.expiryDate = new Date(updatedFoodData.expiryDate);
    }

    const updateDoc = { $set: updatedFoodData };

    const result = await foodCollection.updateOne(filter, updateDoc);
    res.send(result);

  } catch (error) {
    console.error("Error updating food item:", error);
    res.status(500).send({ message: "Failed to update food item" });
  }
});

app.post('/food',verifyFBToken, async (req, res) => {
  try {
    const foodData = { ...req.body };

    // Ensure expiryDate is stored as Date
    if (foodData.expiryDate) {
      foodData.expiryDate = new Date(foodData.expiryDate);
    }

    // Ensure quantity is number
    if (foodData.quantity !== undefined) {
      foodData.quantity = parseInt(foodData.quantity);
    }

    const result = await foodCollection.insertOne(foodData);
    res.send(result);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: 'Failed to add food item' });
  }
});


// delete food
app.delete('/foods/:id',verifyFBToken,  async (req, res) => {
  const id = req.params.id;
  
  const query = { _id: new ObjectId(id) };
  const result = await foodCollection.deleteOne(query);
  res.send(result);
});
// all food
// API endpoint: GET /all-foods
app.get('/all-foods', async (req, res) => {
  try {
    const {
      q,           // search term
      category,    // category filter
      sort,        // sorting key
      page = 1,    // page number, default 1
      limit = 10   // items per page, default 10
    } = req.query;

    const filter = {};

    // Search by foodTitle (case insensitive)
    if (q) {
      filter.foodTitle = { $regex: q, $options: 'i' };
    }

    // Filter by category
    if (category) {
      filter.category = category;
    }

    // Calculate pagination skip
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Sorting object
    let sortObj = {};
    if (sort) {
      // Example: sort = "expiryDate" or "-quantity" (desc)
      if (sort.startsWith('-')) {
        sortObj[sort.substring(1)] = -1;
      } else {
        sortObj[sort] = 1;
      }
    } else {
      sortObj = { addedDate: -1 }; // default sort newest first
    }

    // Get total count for pagination
    const total = await foodCollection.countDocuments(filter);

    // Fetch data with filters, sorting, and pagination
    const data = await foodCollection.find(filter)
      .sort(sortObj)
      .skip(skip)
      .limit(parseInt(limit))
      .toArray();

    res.json({
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      data
    });

  } catch (err) {
    console.error('Failed to fetch foods:', err);
    res.status(500).json({ message: 'Server Error' });
  }
});
// add tocart
// GET paginated foods by user email
app.get('/card/:email',verifyFBToken, async (req, res) => {
  const userEmail = req.params.email;  // fix: use req.params.email not {userEmail}
  console.log(userEmail);              // fix typo: 'confirm.log' -> 'console.log'
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;

  try {
    const query = { userEmail };
    const total = await addtoCardCollection.countDocuments(query);

    const items = await addtoCardCollection
      .find(query)
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    res.json({ total, items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch data' });
  }
});

// DELETE food item by _id
app.delete('/cart/:id',verifyFBToken, async (req, res) => {
  const id = req.params.id;

  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }

  try {
    const result = await addtoCardCollection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 1) {
      res.json({ message: 'Item deleted successfully' });
    } else {
      res.status(404).json({ message: 'Item not found' });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});
// POST /cart
app.post('/cart',verifyFBToken, async (req, res) => {
  const cartItem = req.body;
  const result = await addtoCardCollection.insertOne(cartItem);
  res.send(result);
});

    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);


app.get('/',(req,res)=>{
res.send("FoodTracking on this side")
});

app.listen(port,()=>{
    console.log(`FoodTracking on this side runing on port ${port}`)
})