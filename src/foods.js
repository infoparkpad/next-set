// Typical values for a normal portion, rounded. name|portion|kcal|protein|carbs|fat
export const COMMON = `Egg, large|1 egg|72|6|0|5
Egg whites|1/2 cup|63|13|1|0
Chicken breast, cooked|4 oz|187|35|0|4
Chicken thigh, cooked|4 oz|235|28|0|13
Ground beef 90%, cooked|4 oz|230|28|0|12
Ground beef 80%, cooked|4 oz|290|27|0|19
Steak, sirloin|6 oz|330|46|0|15
Ground turkey 93%, cooked|4 oz|195|25|0|10
Turkey deli slices|3 oz|90|16|3|1
Pork chop, cooked|5 oz|290|37|0|14
Bacon|2 slices|90|6|0|7
Salmon, cooked|5 oz|290|31|0|18
Tuna, canned in water|1 can (5 oz)|120|26|0|1
Shrimp, cooked|4 oz|112|27|0|0
Tofu, firm|4 oz|165|18|3|10
White rice, cooked|1 cup|205|4|45|0
Brown rice, cooked|1 cup|218|5|46|2
Pasta, cooked|1 cup|200|7|39|1
Potato, baked|1 medium|161|4|37|0
Sweet potato|1 medium|112|2|26|0
Oats, dry|1/2 cup|150|5|27|3
Bread, whole wheat|1 slice|90|4|16|1
Bagel|1 bagel|270|10|53|2
Tortilla, flour|1 (8 in)|145|4|24|4
Black beans|1/2 cup|114|8|20|0
Lentils, cooked|1 cup|230|18|40|1
Cereal|1 cup|140|3|30|2
Greek yogurt, nonfat|3/4 cup|100|17|6|0
Cottage cheese, low fat|1/2 cup|90|12|5|3
Milk, 2%|1 cup|122|8|12|5
Milk, whole|1 cup|149|8|12|8
Cheddar cheese|1 slice (1 oz)|113|7|0|9
String cheese|1 stick|80|7|1|6
Whey protein|1 scoop|120|24|3|2
Protein bar|1 bar|210|20|23|7
Peanut butter|2 tbsp|190|7|7|16
Almonds|1 oz|164|6|6|14
Mixed nuts|1 oz|173|5|6|16
Trail mix|1/4 cup|170|5|16|11
Beef jerky|1 oz|80|11|6|1
Banana|1 medium|105|1|27|0
Apple|1 medium|95|0|25|0
Orange|1 medium|62|1|15|0
Clementine|1 fruit|35|1|9|0
Strawberries|1 cup|49|1|12|0
Blueberries|1 cup|84|1|21|0
Pineapple|1 cup|82|1|22|0
Watermelon|1 cup|46|1|11|0
Peach|1 medium|59|1|14|0
Pear|1 medium|101|1|27|0
Spinach, raw|1 cup|7|1|1|0
Bell pepper|1 medium|31|1|7|0
Berries|1 cup|80|1|20|0
Grapes|1 cup|104|1|27|0
Avocado|1/2|120|1|6|11
Broccoli, cooked|1 cup|55|4|11|1
Green beans|1 cup|44|2|10|0
Salad greens|2 cups|15|1|3|0
Carrots|1 cup|50|1|12|0
Olive oil|1 tbsp|119|0|0|14
Butter|1 tbsp|102|0|0|12
Mayo|1 tbsp|94|0|0|10
Ranch dressing|2 tbsp|130|0|2|13
Ketchup|1 tbsp|17|0|5|0
Honey|1 tbsp|64|0|17|0
Hummus|1/4 cup|100|5|9|6
Pizza, cheese|1 slice|285|12|36|10
Cheeseburger, fast food|1 burger|300|15|33|13
French fries|medium|340|4|44|16
Chicken nuggets|10 pieces|410|24|25|24
Burrito, chicken|1 large|950|55|105|33
Sub sandwich, turkey|6 in|330|20|48|6
Coffee, black|1 cup|2|0|0|0
Latte, 2% milk|12 oz|150|10|15|6
Orange juice|1 cup|110|2|26|0
Soda|12 oz can|140|0|39|0
Sports drink|20 oz|140|0|36|0
Beer|12 oz|150|2|13|0
Light beer|12 oz|100|1|6|0
Wine|5 oz|125|0|4|0
Ice cream|1/2 cup|140|2|16|7
Chocolate chip cookie|1 cookie|150|2|20|7
Potato chips|1 oz|152|2|15|10
Granola bar|1 bar|140|2|22|5`.split('\n').map(l => { const [name, per, kcal, p, c, f] = l.split('|'); return { name, per, kcal: +kcal, p: +p, c: +c, f: +f } })

// name|minutes|kcal|p|c|f|where|contains|when|how
export const IDEAS = `Two eggs in cooking spray|2|145|12|1|10|kitchen|egg|am day|Medium heat, lid on, no flipping needed.
Three eggs and toast|5|310|22|17|16|kitchen|egg gluten|am day|Scramble the eggs while the toast is down.
Egg white wrap with cheese|4|290|27|25|9|kitchen|egg gluten dairy|am day|1/2 cup of whites, one slice of cheese, one tortilla.
Microwave egg mug|2|225|19|2|15|microwave kitchen|egg dairy|am day|Two eggs and a slice of cheese in a mug. Stir halfway.
Protein oats|3|330|32|37|6|microwave kitchen|dairy gluten|am day|Cook 1/2 cup of oats, then stir in a scoop of whey.
Overnight oats with yogurt|3|400|28|56|7|kitchen microwave|dairy gluten|am day|Mix it tonight and grab it tomorrow.
Greek yogurt, berries and granola|1|300|21|48|4|kitchen store microwave|dairy gluten|am day pm|A single-serve cup works too.
Cottage cheese and fruit|1|190|25|19|4|kitchen store microwave|dairy|am day pm|One cup of cottage cheese. Slow protein, good before bed.
Shake with milk and banana|2|350|33|42|7|kitchen shaker|dairy|am day pm|One scoop, a cup of milk, one banana.
Bulking shake|3|640|42|63|24|kitchen|dairy nuts|am day|Whey, whole milk, banana, 2 tbsp peanut butter, 1/4 cup oats.
Shake with water|1|120|24|3|2|shaker kitchen||am day pm|The fastest protein there is.
Tuna packet and crackers|1|220|21|18|6|store microwave kitchen shaker|fish gluten|day|Needs no fridge. Keep one in your bag.
Tuna melt|6|420|38|33|14|kitchen|fish gluten dairy|day|Tuna, a slice of cheese and two slices of bread in a pan.
Turkey and cheese roll-ups|2|205|24|4|10|kitchen store microwave|dairy|day pm|Three ounces of turkey and a stick of cheese.
Turkey sandwich|3|350|27|37|10|kitchen microwave|gluten dairy|day|Add mustard instead of mayo to save 90 calories.
Beef jerky and a banana|1|185|12|33|1|store||am day|Every gas station has it.
Protein bar and milk|1|330|28|35|12|store|dairy nuts|am day|Look for 20 g of protein or more.
Rotisserie chicken and rice cup|3|420|42|45|7|store microwave kitchen||day|90-second rice and a quarter of the chicken.
Chicken, rice and broccoli|15|460|43|52|6|kitchen microwave||day|Cook a big batch once and reheat for 2 minutes.
Ground turkey tacos|12|520|38|46|20|kitchen|gluten|day|Two tortillas, 5 oz of turkey, salsa.
Steak and potato|18|560|50|38|22|kitchen||day|Microwave the potato while the steak cooks.
Salmon and rice|15|540|36|47|22|kitchen|fish|day|Air fryer at 400 for about 9 minutes.
Shrimp stir-fry|10|420|34|56|6|kitchen|shellfish|day|Frozen shrimp and frozen vegetables, straight in the pan.
Tofu rice bowl|12|450|27|55|14|kitchen|soy|day|Press the tofu, then crisp it in a hot pan.
Lentil soup and bread|3|360|21|60|4|kitchen microwave|gluten|day|Canned is fine.
Bean and cheese burrito|3|430|20|58|13|microwave kitchen|gluten dairy|day|Add Greek yogurt on top for 8 g more protein.
Frozen high-protein meal|5|380|28|42|11|microwave|dairy gluten|day|Pick one with 25 g of protein or more.
Edamame|3|190|18|14|8|microwave kitchen|soy|day pm|One cup of the frozen kind, plus salt.
Hard-boiled eggs and fruit|1|240|13|26|10|store kitchen microwave cafe|egg|am day|Sold in two-packs at most coffee shops.
Grilled chicken and two sides|1|520|42|45|18|cafeteria restaurant||day|Ask for double chicken and one starch.
Salad bar with chicken|2|430|38|22|20|cafeteria||day|Load the protein first and go easy on the dressing.
Omelet station|3|380|28|6|27|cafeteria|egg dairy|am|Three eggs and vegetables. Add toast if you train today.
Chicken burrito bowl|1|680|50|68|22|restaurant||day|Double chicken adds about 180 calories and 32 g of protein.
Burger, no fries|1|540|32|41|27|restaurant|gluten dairy|day|Add a side of fruit or a baked potato.
Sushi or poke bowl|1|600|34|78|15|restaurant store|fish soy|day|Ask for extra fish and skip the spicy mayo.
Grilled chicken sandwich|1|400|29|44|11|restaurant cafe cafeteria|gluten|day|Grilled saves about 100 calories over fried.
Six-inch turkey sub, double meat|1|400|32|49|8|restaurant|gluten|day|Double meat is the cheapest upgrade there.
Egg and cheese sandwich|1|400|19|38|18|cafe cafeteria restaurant|egg gluten dairy|am|Order a second egg if they'll do it.
Egg bites and a latte|1|440|29|24|25|cafe|egg dairy|am day|Swap to black coffee to save 150 calories.
Protein box|1|470|23|40|24|cafe store|egg dairy nuts gluten|am day|Eggs, cheese, fruit and nut butter.`.split('\n').map(l => { const [name, min, kcal, p, c, f, at, has, when, how] = l.split('|'); return { name, min: +min, kcal: +kcal, p: +p, c: +c, f: +f, at: at.split(' '), has: has ? has.split(' ') : [], when: when ? when.split(' ') : null, how } })
