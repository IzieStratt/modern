import assert from 'node:assert/strict'
import test from 'node:test'
import { formatPlace, placeFromAddress } from '../src/lib/geocode.ts'

test('place names follow the app: "Sublocality, Locality Region"', () => {
  assert.equal(formatPlace('Neighbourhood', 'Suburb', 'State'), 'Neighbourhood, Suburb State')
  assert.equal(formatPlace(undefined, 'Suburb', 'State'), 'Suburb, State')
  assert.equal(formatPlace(undefined, undefined, 'State'), 'State')
  assert.equal(formatPlace('Neighbourhood', 'Suburb'), 'Neighbourhood, Suburb')
  assert.equal(formatPlace(), null)
})

test('a repeated part is only named once', () => {
  assert.equal(formatPlace('City', 'City', 'State'), 'City, State')
})

test('OpenStreetMap addresses map onto the app parts', () => {
  assert.equal(placeFromAddress({ suburb: 'Suburb', city: 'City', territory: 'Territory' }), 'Suburb, Territory')
  assert.equal(placeFromAddress({ suburb: 'Suburb', city: 'City', state: 'State' }), 'Suburb, State')
  assert.equal(placeFromAddress({ neighbourhood: 'Neighbourhood', suburb: 'Suburb', city: 'City', state: 'State' }), 'Neighbourhood, Suburb State')
  assert.equal(placeFromAddress({ town: 'Town', state: 'State' }), 'Town, State')
  assert.equal(placeFromAddress({ country: 'Country' }), null)
})
