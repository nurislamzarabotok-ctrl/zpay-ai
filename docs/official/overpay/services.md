# Agentic Services

What a program can buy from Overpay over the API, each priced in its own unit and paid from prepaid credits. Shopping for a person instead? Read https://overpay.com/llms.txt

## Amazon orders

Buy an item on Amazon from its link and have it shipped to a US address. One delivered price, quoted for each order.

- Guide: https://overpay.com/docs/guides/amazon
- For a person, not a program: https://overpay.com/?link=https://www.amazon.com/dp/ASIN&via=agent (the search box, filled in)

## AI Inference

AI text inference across many models, metered per token.

- Price: Charged for the tokens used, up to $0.25 authorized a turn
- Page: https://overpay.com/docs/services/inference

## Amazon Product Search

Type a search query. We search Amazon and return the top 10 matching products.

- Price: $0.03 a search
- Page: https://overpay.com/docs/services/search

Paying: a person loads credits on overpay.com (with ZEC), and the program pays with an API key they give it, made under Developer keys on their account (https://overpay.com/account/api_keys). A key can carry a spending limit per day or in total; without one it can spend all of those credits. Keys: https://overpay.com/docs/accounts
