
// TheMealDB API 配置
const MEALDB_API_BASE = 'https://www.themealdb.com/api/json/v1/1';

function parseIngredientList(raw) {
    if (!raw) return [];
    return raw
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
}

// 搜索菜谱函数
function searchRecipes(event, category) {
    event.preventDefault();
    
    const input = document.getElementById('ingredient-input');
    const ingredient = input ? input.value.trim() : '';
    
    if (!ingredient) {
        alert('Please enter an ingredient');
        return;
    }
    
    // 跳转到结果页面，并携带搜索关键词
    window.location.href = `results.html?ingredient=${encodeURIComponent(ingredient)}&category=${encodeURIComponent(category)}`;
}

// 获取 URL 参数
function getUrlParams() {
    const params = new URLSearchParams(window.location.search);
    return {
        ingredient: params.get('ingredient'),
        category: params.get('category'),
        mealId: params.get('mealId')
    };
}

// 显示搜索结果
async function displayResults() {
    const params = getUrlParams();
    
    if (!params.ingredient) {
        // 如果没有搜索词，显示默认图片
        const defaultImage = document.getElementById('default-image');
        if (defaultImage) {
            defaultImage.style.display = 'block';
        }
        return;
    }
    
    // 有搜索词时隐藏默认图片
    const defaultImage = document.getElementById('default-image');
    if (defaultImage) {
        defaultImage.style.display = 'none';
    }
    
    const resultsContainer = document.getElementById('results-container');
    const titleElement = document.getElementById('search-title');
    
    if (!resultsContainer) {
        return;
    }
    
    // 更新标题
    if (titleElement) {
        titleElement.textContent = `Results for "${params.ingredient}"`;
    }

    resultsContainer.innerHTML = '<div class="results-loading" style="grid-column: 1/-1; text-align: center; padding: 20px;">Loading...</div>';
    
    try {
        const ingredients = parseIngredientList(params.ingredient);

        if (ingredients.length === 0) {
            window.location.href = 'no-results.html';
            return;
        }

        // 第一步：按食材获取候选菜谱
        // 注意：API 只能按单个食材过滤。如果输入多个，我们取第一个的结果，或者取交集。
        const ingredientMealLists = await Promise.all(
            ingredients.map(async (ing) => {
                try {
                    const resp = await fetch(`${MEALDB_API_BASE}/filter.php?i=${encodeURIComponent(ing)}`);
                    const json = await resp.json();
                    return Array.isArray(json.meals) ? json.meals : [];
                } catch (e) {
                    console.error(`Error fetching ingredient ${ing}:`, e);
                    return [];
                }
            })
        );

        // 过滤掉空的列表
        const validLists = ingredientMealLists.filter(list => list.length > 0);
        
        if (validLists.length === 0) {
            window.location.href = 'no-results.html';
            return;
        }

        // 取交集：满足所有输入食材
        let commonMeals = validLists[0];
        for (let i = 1; i < validLists.length; i++) {
            const currentIds = new Set(validLists[i].map(m => m.idMeal));
            commonMeals = commonMeals.filter(m => currentIds.has(m.idMeal));
        }

        if (commonMeals.length === 0) {
            window.location.href = 'no-results.html';
            return;
        }

        // 第二步：按 id 获取完整菜谱详情
        // 这里为了展示分类和地区，保留详情获取
        const MAX_RESULTS = 12;
        const displayList = commonMeals.slice(0, MAX_RESULTS);
        
        const detailMeals = await Promise.all(
            displayList.map(async (meal) => {
                try {
                    const resp = await fetch(`${MEALDB_API_BASE}/lookup.php?i=${meal.idMeal}`);
                    const json = await resp.json();
                    return json && Array.isArray(json.meals) ? json.meals[0] : meal;
                } catch (e) {
                    return meal;
                }
            })
        );

        resultsContainer.innerHTML = detailMeals.map(meal => `
            <a href="steps.html?mealId=${meal.idMeal}" class="result-item" data-meal-id="${meal.idMeal}" style="text-decoration: none; color: inherit; display: block; margin-bottom: 20px;">
                <img src="${meal.strMealThumb}" alt="${meal.strMeal}" class="result-image" style="width: 100%; border-radius: 8px;">
                <div class="result-info" style="padding: 10px 0;">
                    <p class="result-name" style="font-weight: bold; margin: 5px 0;">${meal.strMeal}</p>
                    <p class="result-category" style="font-size: 0.9em; color: #666;">${meal.strCategory || ''}${meal.strArea ? ' - ' + meal.strArea : ''}</p>
                </div>
            </a>
        `).join('');
        
    } catch (error) {
        console.error('Error fetching recipes:', error);
        // 如果出错且没有结果，才跳转
        if (resultsContainer.innerHTML.includes('Loading')) {
            window.location.href = 'no-results.html';
        }
    }
}

// 显示菜谱详情
async function displayMealDetails() {
    const params = getUrlParams();
    if (!params.mealId) return;

    const titleElement = document.querySelector('.fruitPancake');
    // const ingredientsElement = document.getElementById('ingredients-container');
    const stepsContainer = document.getElementById('steps-container');
    const mealImage = document.querySelector('.iMg21971');

    if (!stepsContainer) return;

    try {
        const resp = await fetch(`${MEALDB_API_BASE}/lookup.php?i=${params.mealId}`);
        const json = await resp.json();
        if (!json.meals || json.meals.length === 0) return;

        const meal = json.meals[0];

        // 更新标题
        if (titleElement) titleElement.textContent = meal.strMeal;
        if (document.title) document.title = `${meal.strMeal} - Cooking with Constraints`;

        // 更新图片
        if (mealImage) mealImage.src = meal.strMealThumb;

        // 提取食材
        const ingredients = [];
        for (let i = 1; i <= 20; i++) {
            const ing = meal[`strIngredient${i}`];
            const measure = meal[`strMeasure${i}`];
            if (ing && ing.trim()) {
                ingredients.push(`${measure ? measure.trim() : ''} ${ing.trim()}`.trim());
            }
        }
        if (ingredientsElement) {
            ingredientsElement.innerHTML = `<p><strong>Ingredients:</strong> ${ingredients.join(', ')}</p>`;
        }

        // 更新步骤
        const instructions = meal.strInstructions
            .split(/\r?\n/)
            .filter(line => line.trim().length > 0);
        
        let stepsHtml = `<p class="ourMenu">Steps:</p>`;
        instructions.forEach((step, index) => {
            // 尝试分离标题和内容（如果 API 返回格式支持）
            let stepTitle = `Step ${index + 1}`;
            let stepContent = step;
            
            stepsHtml += `
                <div class="autoWrapper7" style="margin-bottom: 20px;">
                    <p class="a1">${index + 1}</p>
                    <p class="preheatTheOvenPrehea3">
                        <span class="preheatTheOvenPrehea" style="font-weight: bold; display: block;">${stepTitle}</span>
                        <span class="preheatTheOvenPrehea2">${stepContent}</span>
                    </p>
                </div>
                <div class="line14" style="height: 1px; background: #eee; margin: 10px 0;"></div>
            `;
        });
        if (stepsContainer) stepsContainer.innerHTML = stepsHtml;

    } catch (error) {
        console.error('Error fetching meal details:', error);
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    const resultsContainer = document.getElementById('results-container');
    if (resultsContainer) {
        displayResults();
    }

    // 检查是否在详情页 (steps.html)
    if (document.querySelector('.aSteps')) {
        displayMealDetails();
    }
});
