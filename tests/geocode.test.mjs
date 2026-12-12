import assert from 'node:assert/strict'
import test from 'node:test'
import { formatPlace, placeFromAddress } from '../src/lib/geocode.ts'

test('place names follow the app: "Sublocality, Locality Region"', () => {
  assert.equal(formatPlace('Prospect Heights', 'Brooklyn', 'New York'), 'Prospect Heights, Brooklyn New York')
  assert.equal(formatPlace(undefined, 'Brooklyn', 'New York'), 'Brooklyn, New York')
  assert.equal(formatPlace(undefined, undefined, 'New York'), 'New York')
  assert.equal(formatPlace('Prospect Heights', 'Brooklyn'), 'Prospect Heights, Brooklyn')
  assert.equal(formatPlace(), null)
})

test('a repeated part is only named once', () => {
  assert.equal(formatPlace('Sydney', 'Sydney', 'New South Wales'), 'Sydney, New South Wales')
})

test('OpenStreetMap addresses map onto the app parts', () => {
  assert.equal(placeFromAddress({ suburb: 'Cook', city: 'Canberra', territory: 'Australian Capital Territory' }), 'Cook, Australian Capital Territory')
  assert.equal(placeFromAddress({ suburb: 'Surry Hills', city: 'Sydney', state: 'New South Wales' }), 'Surry Hills, New South Wales')
  assert.equal(placeFromAddress({ neighbourhood: 'Prospect Heights', suburb: 'Brooklyn', city: 'New York', state: 'New York' }), 'Prospect Heights, Brooklyn New York')
  assert.equal(placeFromAddress({ town: 'Katoomba', state: 'New South Wales' }), 'Katoomba, New South Wales')
  assert.equal(placeFromAddress({ country: 'Antarctica' }), null)
})
